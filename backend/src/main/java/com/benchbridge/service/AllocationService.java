package com.benchbridge.service;

import com.benchbridge.dto.AllocationDtos;
import com.benchbridge.dto.MatchingDtos;
import com.benchbridge.entity.*;
import com.benchbridge.enums.AllocationStatus;
import com.benchbridge.enums.EligibilityStatus;
import com.benchbridge.enums.ProjectAllocationStatus;
import com.benchbridge.enums.ProjectStatus;
import com.benchbridge.exception.BadRequestException;
import com.benchbridge.exception.ForbiddenException;
import com.benchbridge.exception.ResourceNotFoundException;
import com.benchbridge.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class AllocationService {

    private static final List<ProjectAllocationStatus> OPEN_OR_ACTIVE = List.of(
            ProjectAllocationStatus.SHORTLISTED,
            ProjectAllocationStatus.PENDING_APPROVAL,
            ProjectAllocationStatus.APPROVED,
            ProjectAllocationStatus.ACTIVE
    );

    private static final List<ProjectAllocationStatus> APPROVED_OR_ACTIVE = List.of(
            ProjectAllocationStatus.APPROVED,
            ProjectAllocationStatus.ACTIVE
    );

    private final AllocationRepository allocationRepository;
    private final AllocationHistoryRepository historyRepository;
    private final ProjectRepository projectRepository;
    private final ProjectSkillRequirementRepository requirementRepository;
    private final EmployeeRepository employeeRepository;
    private final EmployeeSkillRepository employeeSkillRepository;
    private final UserRepository userRepository;
    private final BenchHistoryRepository benchHistoryRepository;
    private final MatchingEngineService matchingEngineService;
    private final AuditLogService auditLogService;

    public AllocationService(
            AllocationRepository allocationRepository,
            AllocationHistoryRepository historyRepository,
            ProjectRepository projectRepository,
            ProjectSkillRequirementRepository requirementRepository,
            EmployeeRepository employeeRepository,
            EmployeeSkillRepository employeeSkillRepository,
            UserRepository userRepository,
            BenchHistoryRepository benchHistoryRepository,
            MatchingEngineService matchingEngineService,
            AuditLogService auditLogService) {
        this.allocationRepository = allocationRepository;
        this.historyRepository = historyRepository;
        this.projectRepository = projectRepository;
        this.requirementRepository = requirementRepository;
        this.employeeRepository = employeeRepository;
        this.employeeSkillRepository = employeeSkillRepository;
        this.userRepository = userRepository;
        this.benchHistoryRepository = benchHistoryRepository;
        this.matchingEngineService = matchingEngineService;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public List<AllocationDtos.AllocationDto> getAllAllocations(Long projectId, Long employeeId) {
        List<Allocation> list;
        if (projectId != null) {
            list = allocationRepository.findByProjectId(projectId);
        } else if (employeeId != null) {
            list = allocationRepository.findByEmployeeId(employeeId);
        } else {
            list = allocationRepository.findAll();
        }
        return list.stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public AllocationDtos.AllocationDto getAllocationById(Long id) {
        return toDto(allocationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Allocation not found")));
    }

    @Transactional(readOnly = true)
    public List<AllocationDtos.AllocationHistoryDto> getAllocationHistory(Long allocationId) {
        return historyRepository.findByAllocationIdOrderByChangedAtDesc(allocationId).stream()
                .map(h -> new AllocationDtos.AllocationHistoryDto(
                        h.getId(),
                        h.getAllocation().getId(),
                        h.getEmployee().getId(),
                        h.getEmployee().getFullName(),
                        h.getProject().getId(),
                        h.getProject().getName(),
                        h.getPreviousStatus(),
                        h.getNewStatus(),
                        h.getChangedBy() != null ? h.getChangedBy().getFullName() : "System",
                        h.getRemarks(),
                        h.getChangedAt()
                ))
                .toList();
    }

    @Transactional
    public AllocationDtos.AllocationDto createAllocationRequest(AllocationDtos.CreateAllocationRequest request, String actorEmail, boolean isProjectManager) {
        Project project = projectRepository.findById(request.projectId())
                .orElseThrow(() -> new ResourceNotFoundException("Project not found"));
        if (isProjectManager && (project.getCreatedBy() == null || !project.getCreatedBy().getEmail().equalsIgnoreCase(actorEmail))) {
            throw new ForbiddenException("Project Managers can only request allocations for their own projects");
        }
        Employee employee = employeeRepository.findById(request.employeeId())
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        User actor = userRepository.findByEmailIgnoreCase(actorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Actor user not found"));

        if (employee.getAllocationStatus() == AllocationStatus.ALLOCATED
                || allocationRepository.existsByEmployeeIdAndStatusIn(employee.getId(), APPROVED_OR_ACTIVE)) {
            throw new BadRequestException("Employee is already allocated to an active project");
        }

        if (allocationRepository.existsByProjectIdAndEmployeeIdAndStatusIn(project.getId(), employee.getId(), OPEN_OR_ACTIVE)) {
            throw new BadRequestException("An active or shortlisted allocation record already exists for this employee and project");
        }

        List<ProjectSkillRequirement> reqs = requirementRepository.findByProjectId(project.getId());
        Map<Long, Integer> empSkills = employeeSkillRepository.findByEmployeeId(employee.getId()).stream()
                .collect(Collectors.toMap(es -> es.getSkill().getId(), EmployeeSkill::getProficiencyLevel));
        MatchingDtos.MatchResultDto match = matchingEngineService.evaluateCandidate(project, employee, reqs, empSkills);

        if (match.eligibilityStatus() == EligibilityStatus.NOT_ELIGIBLE) {
            throw new BadRequestException("Candidate is NOT_ELIGIBLE: " + match.explanation());
        }

        boolean shortlistOnly = Boolean.TRUE.equals(request.shortlistOnly());
        ProjectAllocationStatus initialStatus = shortlistOnly
                ? ProjectAllocationStatus.SHORTLISTED
                : ProjectAllocationStatus.PENDING_APPROVAL;

        Allocation allocation = new Allocation();
        allocation.setProject(project);
        allocation.setEmployee(employee);
        allocation.setStatus(initialStatus);
        allocation.setAllocationPercentage(request.allocationPercentage() != null ? request.allocationPercentage() : 100);
        allocation.setStartDate(request.startDate() != null ? request.startDate() : project.getStartDate());
        allocation.setEndDate(request.endDate() != null ? request.endDate() : project.getExpectedEndDate());
        allocation.setMatchScoreAtAllocation(match.compatibilityScore());
        allocation.setRequestedBy(actor);
        allocation.setNotes(request.notes());

        Allocation saved = allocationRepository.save(allocation);
        recordHistory(saved, null, initialStatus.name(), actor,
                (shortlistOnly ? "Shortlisted candidate" : "Submitted for RM approval") + " (Match Score: " + match.compatibilityScore() + "%)");
        auditLogService.log(shortlistOnly ? "CANDIDATE_SHORTLISTED" : "ALLOCATION_REQUESTED", "Allocation", saved.getId().toString(),
                (shortlistOnly ? "Shortlisted " : "Requested allocation for ") + employee.getEmployeeCode() + " to " + project.getProjectCode());
        return toDto(saved);
    }

    @Transactional
    public AllocationDtos.AllocationDto submitAllocation(Long allocationId, String actorEmail, boolean isProjectManager) {
        Allocation allocation = allocationRepository.findById(allocationId)
                .orElseThrow(() -> new ResourceNotFoundException("Allocation not found"));
        User actor = userRepository.findByEmailIgnoreCase(actorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (isProjectManager && (allocation.getRequestedBy() == null || !allocation.getRequestedBy().getEmail().equalsIgnoreCase(actorEmail))) {
            throw new ForbiddenException("Project Managers can only submit their own shortlisted requests");
        }
        if (allocation.getStatus() != ProjectAllocationStatus.SHORTLISTED) {
            throw new BadRequestException("Only SHORTLISTED allocations can be submitted for approval");
        }
        allocation.setStatus(ProjectAllocationStatus.PENDING_APPROVAL);
        Allocation saved = allocationRepository.save(allocation);
        recordHistory(saved, ProjectAllocationStatus.SHORTLISTED.name(), ProjectAllocationStatus.PENDING_APPROVAL.name(), actor,
                "Submitted shortlisted candidate for RM approval");
        auditLogService.log("ALLOCATION_SUBMITTED", "Allocation", saved.getId().toString(),
                "Submitted allocation " + saved.getId() + " for RM approval");
        return toDto(saved);
    }

    @Transactional
    public AllocationDtos.AllocationDto rejectAllocation(Long allocationId, String remarks, String managerEmail) {
        Allocation allocation = allocationRepository.findById(allocationId)
                .orElseThrow(() -> new ResourceNotFoundException("Allocation not found"));
        User manager = userRepository.findByEmailIgnoreCase(managerEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Manager user not found"));
        if (allocation.getStatus() != ProjectAllocationStatus.PENDING_APPROVAL && allocation.getStatus() != ProjectAllocationStatus.SHORTLISTED) {
            throw new BadRequestException("Only pending or shortlisted allocations can be rejected");
        }
        String reason = (remarks != null && !remarks.isBlank()) ? remarks.trim() : "Rejected by Resource Manager";
        String previousStatus = allocation.getStatus().name();
        allocation.setStatus(ProjectAllocationStatus.REJECTED);
        allocation.setApprovedBy(manager);
        allocation.setNotes(reason);
        Allocation saved = allocationRepository.save(allocation);
        recordHistory(saved, previousStatus, ProjectAllocationStatus.REJECTED.name(), manager, reason);
        auditLogService.log("ALLOCATION_REJECTED", "Allocation", saved.getId().toString(),
                "Rejected allocation of " + allocation.getEmployee().getEmployeeCode() + " to " + allocation.getProject().getProjectCode() + ": " + reason);
        return toDto(saved);
    }

    @Transactional
    public AllocationDtos.AllocationDto approveAllocation(Long allocationId, String remarks, String managerEmail) {
        Allocation allocation = allocationRepository.findById(allocationId)
                .orElseThrow(() -> new ResourceNotFoundException("Allocation not found"));
        User manager = userRepository.findByEmailIgnoreCase(managerEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Manager user not found"));

        if (allocation.getStatus() == ProjectAllocationStatus.APPROVED || allocation.getStatus() == ProjectAllocationStatus.ACTIVE) {
            throw new BadRequestException("Allocation is already approved");
        }
        if (allocation.getStatus() == ProjectAllocationStatus.CANCELLED) {
            throw new BadRequestException("Cannot approve a cancelled allocation");
        }

        Employee employee = allocation.getEmployee();
        Project project = allocation.getProject();

        if (employee.getAllocationStatus() == AllocationStatus.ALLOCATED
                || allocationRepository.existsByEmployeeIdAndStatusIn(employee.getId(), APPROVED_OR_ACTIVE)) {
            throw new BadRequestException("Employee is already allocated to another project");
        }

        long currentTeamSize = allocationRepository.countByProjectIdAndStatusIn(project.getId(), APPROVED_OR_ACTIVE);
        if (currentTeamSize >= project.getRequiredEmployees()) {
            throw new BadRequestException("Project has already reached its required team size (" + project.getRequiredEmployees() + ")");
        }

        String previousStatus = allocation.getStatus().name();
        allocation.setStatus(ProjectAllocationStatus.APPROVED);
        allocation.setApprovedBy(manager);
        if (remarks != null && !remarks.isBlank()) {
            allocation.setNotes(remarks);
        }
        Allocation saved = allocationRepository.save(allocation);

        // Update employee status from BENCH/TRAINING to ALLOCATED and close bench history
        AllocationStatus prevEmpStatus = employee.getAllocationStatus();
        int benchDays = employee.getBenchStartDate() != null
                ? (int) Math.max(0, ChronoUnit.DAYS.between(employee.getBenchStartDate(), LocalDate.now()))
                : 0;
        employee.setAllocationStatus(AllocationStatus.ALLOCATED);
        employee.setBenchStartDate(null);
        employeeRepository.save(employee);

        BenchHistory bh = new BenchHistory();
        bh.setEmployee(employee);
        bh.setStatusFrom(prevEmpStatus.name());
        bh.setStatusTo(AllocationStatus.ALLOCATED.name());
        bh.setStartDate(LocalDate.now());
        bh.setEndDate(LocalDate.now());
        bh.setDurationDays(benchDays);
        bh.setNotes("Allocated to project " + project.getProjectCode() + " (" + project.getName() + ")");
        benchHistoryRepository.save(bh);

        if (currentTeamSize + 1 >= project.getRequiredEmployees() && project.getStatus() == ProjectStatus.OPEN) {
            project.setStatus(ProjectStatus.ACTIVE);
            projectRepository.save(project);
        }

        recordHistory(saved, previousStatus, ProjectAllocationStatus.APPROVED.name(), manager,
                remarks != null && !remarks.isBlank() ? remarks : "Approved by manager");
        auditLogService.log("ALLOCATION_APPROVED", "Allocation", saved.getId().toString(),
                "Approved allocation of " + employee.getEmployeeCode() + " to " + project.getProjectCode());
        return toDto(saved);
    }

    @Transactional
    public AllocationDtos.AllocationDto cancelAllocation(Long allocationId, String remarks, String actorEmail, boolean isProjectManager) {
        Allocation allocation = allocationRepository.findById(allocationId)
                .orElseThrow(() -> new ResourceNotFoundException("Allocation not found"));
        User actor = userRepository.findByEmailIgnoreCase(actorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (isProjectManager) {
            if (allocation.getRequestedBy() == null || !allocation.getRequestedBy().getEmail().equalsIgnoreCase(actorEmail)) {
                throw new ForbiddenException("Project Managers can only cancel their own allocation requests");
            }
            if (allocation.getStatus() != ProjectAllocationStatus.PENDING_APPROVAL && allocation.getStatus() != ProjectAllocationStatus.SHORTLISTED) {
                throw new ForbiddenException("Project Managers can only cancel pending or shortlisted requests");
            }
        }

        if (allocation.getStatus() == ProjectAllocationStatus.CANCELLED) {
            throw new BadRequestException("Allocation is already cancelled");
        }

        String previousStatus = allocation.getStatus().name();
        allocation.setStatus(ProjectAllocationStatus.CANCELLED);
        Allocation saved = allocationRepository.save(allocation);

        if (ProjectAllocationStatus.APPROVED.name().equals(previousStatus)
                || ProjectAllocationStatus.ACTIVE.name().equals(previousStatus)) {
            Employee employee = allocation.getEmployee();
            employee.setAllocationStatus(AllocationStatus.BENCH);
            employee.setBenchStartDate(LocalDate.now());
            employeeRepository.save(employee);

            BenchHistory bh = new BenchHistory();
            bh.setEmployee(employee);
            bh.setStatusFrom(AllocationStatus.ALLOCATED.name());
            bh.setStatusTo(AllocationStatus.BENCH.name());
            bh.setStartDate(LocalDate.now());
            bh.setNotes("Returned to bench after allocation cancellation");
            benchHistoryRepository.save(bh);
        }

        recordHistory(saved, previousStatus, ProjectAllocationStatus.CANCELLED.name(), actor,
                remarks != null && !remarks.isBlank() ? remarks : "Allocation cancelled");
        auditLogService.log("ALLOCATION_CANCELLED", "Allocation", saved.getId().toString(),
                "Cancelled allocation " + saved.getId());
        return toDto(saved);
    }

    private void recordHistory(Allocation allocation, String prev, String next, User actor, String remarks) {
        AllocationHistory history = new AllocationHistory();
        history.setAllocation(allocation);
        history.setEmployee(allocation.getEmployee());
        history.setProject(allocation.getProject());
        history.setPreviousStatus(prev);
        history.setNewStatus(next);
        history.setChangedBy(actor);
        history.setRemarks(remarks);
        historyRepository.save(history);
    }

    private AllocationDtos.AllocationDto toDto(Allocation a) {
        return new AllocationDtos.AllocationDto(
                a.getId(),
                a.getProject().getId(),
                a.getProject().getProjectCode(),
                a.getProject().getName(),
                a.getEmployee().getId(),
                a.getEmployee().getEmployeeCode(),
                a.getEmployee().getFullName(),
                a.getEmployee().getDepartment().getName(),
                a.getStatus(),
                a.getAllocationPercentage(),
                a.getStartDate(),
                a.getEndDate(),
                a.getMatchScoreAtAllocation(),
                a.getRequestedBy() != null ? a.getRequestedBy().getFullName() : null,
                a.getApprovedBy() != null ? a.getApprovedBy().getFullName() : null,
                a.getNotes(),
                a.getCreatedAt()
        );
    }
}
