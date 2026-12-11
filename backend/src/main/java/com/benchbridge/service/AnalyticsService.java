package com.benchbridge.service;

import com.benchbridge.dto.AnalyticsDtos;
import com.benchbridge.dto.MatchingDtos;
import com.benchbridge.entity.*;
import com.benchbridge.enums.AllocationStatus;
import com.benchbridge.enums.BenchRiskLevel;
import com.benchbridge.enums.LearningProgressStatus;
import com.benchbridge.enums.MatchClassification;
import com.benchbridge.enums.ProjectAllocationStatus;
import com.benchbridge.enums.ProjectStatus;
import com.benchbridge.exception.ResourceNotFoundException;
import com.benchbridge.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class AnalyticsService {

    private final EmployeeRepository employeeRepository;
    private final ProjectRepository projectRepository;
    private final ProjectSkillRequirementRepository requirementRepository;
    private final EmployeeSkillRepository employeeSkillRepository;
    private final MatchResultRepository matchResultRepository;
    private final SkillGapRepository skillGapRepository;
    private final EmployeeLearningProgressRepository progressRepository;
    private final AllocationRepository allocationRepository;
    private final EmployeeService employeeService;
    private final SystemConfigService systemConfigService;
    private final MatchingEngineService matchingEngineService;

    public AnalyticsService(
            EmployeeRepository employeeRepository,
            ProjectRepository projectRepository,
            ProjectSkillRequirementRepository requirementRepository,
            EmployeeSkillRepository employeeSkillRepository,
            MatchResultRepository matchResultRepository,
            SkillGapRepository skillGapRepository,
            EmployeeLearningProgressRepository progressRepository,
            AllocationRepository allocationRepository,
            EmployeeService employeeService,
            SystemConfigService systemConfigService,
            MatchingEngineService matchingEngineService) {
        this.employeeRepository = employeeRepository;
        this.projectRepository = projectRepository;
        this.requirementRepository = requirementRepository;
        this.employeeSkillRepository = employeeSkillRepository;
        this.matchResultRepository = matchResultRepository;
        this.skillGapRepository = skillGapRepository;
        this.progressRepository = progressRepository;
        this.allocationRepository = allocationRepository;
        this.employeeService = employeeService;
        this.systemConfigService = systemConfigService;
        this.matchingEngineService = matchingEngineService;
    }

    @Transactional(readOnly = true)
    public AnalyticsDtos.OverviewAnalyticsDto getOverviewAnalytics(
            Long departmentId, BigDecimal minExperience, AllocationStatus statusFilter) {

        List<Employee> employees = employeeRepository.findAll().stream()
                .filter(e -> departmentId == null || e.getDepartment().getId().equals(departmentId))
                .filter(e -> minExperience == null || e.getYearsOfExperience().compareTo(minExperience) >= 0)
                .filter(e -> statusFilter == null || e.getAllocationStatus() == statusFilter)
                .toList();

        long totalEmployees = employees.size();
        long benchEmployees = employees.stream().filter(e -> e.getAllocationStatus() == AllocationStatus.BENCH).count();
        long allocatedEmployees = employees.stream().filter(e -> e.getAllocationStatus() == AllocationStatus.ALLOCATED).count();
        long trainingEmployees = employees.stream().filter(e -> e.getAllocationStatus() == AllocationStatus.TRAINING).count();

        double utilization = totalEmployees > 0
                ? Math.round(((double) allocatedEmployees / totalEmployees) * 1000.0) / 10.0
                : 0.0;

        double avgBenchDuration = employees.stream()
                .filter(e -> e.getAllocationStatus() == AllocationStatus.BENCH)
                .mapToLong(employeeService::calculateBenchDurationDays)
                .average()
                .orElse(0.0);
        avgBenchDuration = Math.round(avgBenchDuration * 10.0) / 10.0;

        Map<String, Long> benchRiskDistribution = new LinkedHashMap<>();
        employees.stream()
                .filter(e -> e.getAllocationStatus() == AllocationStatus.BENCH)
                .forEach(e -> {
                    String risk = systemConfigService.classifyBenchRisk(employeeService.calculateBenchDurationDays(e)).name();
                    benchRiskDistribution.merge(risk, 1L, Long::sum);
                });

        List<Project> projects = projectRepository.findAll();
        long activeProjects = projects.stream().filter(p -> p.getStatus() == ProjectStatus.ACTIVE).count();
        long openProjects = projects.stream().filter(p -> p.getStatus() == ProjectStatus.OPEN || p.getStatus() == ProjectStatus.STAFFING).count();

        Map<String, Long> projectStatusDist = new LinkedHashMap<>();
        for (ProjectStatus ps : ProjectStatus.values()) {
            projectStatusDist.put(ps.name(), projects.stream().filter(p -> p.getStatus() == ps).count());
        }

        List<MatchResult> matchResults = matchResultRepository.findAll();
        Map<String, Long> matchDist = new LinkedHashMap<>();
        for (MatchClassification mc : MatchClassification.values()) {
            matchDist.put(mc.name(), matchResults.stream().filter(m -> m.getClassification() == mc).count());
        }

        List<AnalyticsDtos.NameCountDto> topDemanded = requirementRepository.findTopDemandedSkills().stream()
                .limit(10)
                .map(row -> new AnalyticsDtos.NameCountDto((String) row[0], ((Number) row[1]).longValue()))
                .toList();

        List<AnalyticsDtos.NameCountDto> commonGaps = skillGapRepository.findMostCommonSkillGaps().stream()
                .limit(10)
                .map(row -> new AnalyticsDtos.NameCountDto((String) row[0], ((Number) row[1]).longValue()))
                .toList();

        long totalLearning = progressRepository.count();
        long completedLearning = progressRepository.countByProgressStatus(LearningProgressStatus.COMPLETED);

        List<AnalyticsDtos.SkillDemandDto> skillDemand = computeSkillDemandAnalysis();

        return new AnalyticsDtos.OverviewAnalyticsDto(
                totalEmployees,
                benchEmployees,
                allocatedEmployees,
                trainingEmployees,
                utilization,
                avgBenchDuration,
                activeProjects,
                openProjects,
                completedLearning,
                totalLearning,
                benchRiskDistribution,
                projectStatusDist,
                matchDist,
                topDemanded,
                commonGaps,
                skillDemand
        );
    }

    @Transactional(readOnly = true)
    public List<AnalyticsDtos.SkillDemandDto> computeSkillDemandAnalysis() {
        List<Object[]> demanded = requirementRepository.findTopDemandedSkills();
        List<Employee> benchAndTraining = employeeRepository.findAll().stream()
                .filter(e -> e.getAllocationStatus() == AllocationStatus.BENCH || e.getAllocationStatus() == AllocationStatus.TRAINING)
                .toList();

        Set<Long> benchIds = benchAndTraining.stream().map(Employee::getId).collect(Collectors.toSet());
        Map<String, Long> benchSupplyBySkill = new HashMap<>();
        for (EmployeeSkill es : employeeSkillRepository.findAll()) {
            if (benchIds.contains(es.getEmployee().getId()) && es.getProficiencyLevel() >= 3) {
                benchSupplyBySkill.merge(es.getSkill().getName(), 1L, Long::sum);
            }
        }

        List<AnalyticsDtos.SkillDemandDto> list = new ArrayList<>();
        for (Object[] row : demanded) {
            String skillName = (String) row[0];
            long demandCount = ((Number) row[1]).longValue();
            long mandatoryCount = ((Number) row[2]).longValue();
            long supply = benchSupplyBySkill.getOrDefault(skillName, 0L);
            long shortage = Math.max(0, demandCount - supply);
            String rec = shortage >= 2 ? "HIGH_TRAINING_PRIORITY" : (shortage == 1 ? "MODERATE_TRAINING_PRIORITY" : "SUFFICIENT_SUPPLY");
            list.add(new AnalyticsDtos.SkillDemandDto(skillName, demandCount, mandatoryCount, supply, shortage, rec));
        }
        return list;
    }

    @Transactional(readOnly = true)
    public MatchingDtos.WhatIfAllocationResponse evaluateWhatIfTeam(MatchingDtos.WhatIfAllocationRequest request) {
        Project project = projectRepository.findById(request.projectId())
                .orElseThrow(() -> new ResourceNotFoundException("Project not found"));
        List<ProjectSkillRequirement> requirements = requirementRepository.findByProjectId(project.getId());

        List<MatchingDtos.MatchResultDto> memberResults = new ArrayList<>();
        Set<Long> coveredSkillIds = new HashSet<>();

        for (Long empId : request.employeeIds()) {
            Employee emp = employeeRepository.findById(empId)
                    .orElseThrow(() -> new ResourceNotFoundException("Employee not found: " + empId));
            Map<Long, Integer> empSkills = employeeSkillRepository.findByEmployeeId(empId).stream()
                    .collect(Collectors.toMap(es -> es.getSkill().getId(), EmployeeSkill::getProficiencyLevel));
            MatchingDtos.MatchResultDto result = matchingEngineService.evaluateCandidate(project, emp, requirements, empSkills);
            memberResults.add(result);
            for (ProjectSkillRequirement req : requirements) {
                if (empSkills.getOrDefault(req.getSkill().getId(), 0) >= req.getRequiredProficiency()) {
                    coveredSkillIds.add(req.getSkill().getId());
                }
            }
        }

        List<String> coveredSkills = requirements.stream()
                .filter(r -> coveredSkillIds.contains(r.getSkill().getId()))
                .map(r -> r.getSkill().getName())
                .toList();
        List<String> unfilledSkills = requirements.stream()
                .filter(r -> !coveredSkillIds.contains(r.getSkill().getId()))
                .map(r -> r.getSkill().getName())
                .toList();

        long mandatoryTotal = requirements.stream().filter(ProjectSkillRequirement::isMandatory).count();
        long mandatoryCovered = requirements.stream()
                .filter(r -> r.isMandatory() && coveredSkillIds.contains(r.getSkill().getId()))
                .count();

        double totalCoverage = requirements.isEmpty() ? 100.0
                : Math.round(((double) coveredSkills.size() / requirements.size()) * 1000.0) / 10.0;
        double mandatoryCoverage = mandatoryTotal == 0 ? 100.0
                : Math.round(((double) mandatoryCovered / mandatoryTotal) * 1000.0) / 10.0;
        double avgScore = memberResults.stream()
                .mapToDouble(r -> r.compatibilityScore().doubleValue())
                .average()
                .orElse(0.0);
        avgScore = Math.round(avgScore * 10.0) / 10.0;

        return new MatchingDtos.WhatIfAllocationResponse(
                project.getId(),
                project.getName(),
                memberResults.size(),
                totalCoverage,
                mandatoryCoverage,
                avgScore,
                coveredSkills,
                unfilledSkills,
                memberResults
        );
    }

    @Transactional(readOnly = true)
    public AnalyticsDtos.RmDashboardDto getRmDashboard() {
        List<Employee> employees = employeeRepository.findAll();
        long totalWorkforce = employees.size();
        List<Employee> benchList = employees.stream()
                .filter(e -> e.getAllocationStatus() == AllocationStatus.BENCH)
                .toList();
        long benchEmployees = benchList.size();

        LocalDate today = LocalDate.now();
        long criticalCount = 0;
        long readyForDeployment = 0;

        Map<String, Long> benchDurationBuckets = new LinkedHashMap<>();
        benchDurationBuckets.put("0-15 days", 0L);
        benchDurationBuckets.put("16-30 days", 0L);
        benchDurationBuckets.put("31-60 days", 0L);
        benchDurationBuckets.put("60+ days", 0L);

        for (Employee emp : benchList) {
            long days = employeeService.calculateBenchDurationDays(emp);
            if (systemConfigService.classifyBenchRisk(days) == BenchRiskLevel.CRITICAL) {
                criticalCount++;
            }
            if (emp.getAvailabilityDate() == null || !emp.getAvailabilityDate().isAfter(today)) {
                readyForDeployment++;
            }
            if (days <= 15) benchDurationBuckets.merge("0-15 days", 1L, Long::sum);
            else if (days <= 30) benchDurationBuckets.merge("16-30 days", 1L, Long::sum);
            else if (days <= 60) benchDurationBuckets.merge("31-60 days", 1L, Long::sum);
            else benchDurationBuckets.merge("60+ days", 1L, Long::sum);
        }

        long pendingApprovals = allocationRepository.findByStatus(ProjectAllocationStatus.PENDING_APPROVAL).size();

        Map<String, List<Employee>> byDept = employees.stream()
                .collect(Collectors.groupingBy(e -> e.getDepartment().getName()));
        List<AnalyticsDtos.DepartmentUtilizationDto> deptUtil = byDept.entrySet().stream()
                .map(entry -> {
                    long total = entry.getValue().size();
                    long alloc = entry.getValue().stream().filter(e -> e.getAllocationStatus() == AllocationStatus.ALLOCATED).count();
                    long bench = entry.getValue().stream().filter(e -> e.getAllocationStatus() == AllocationStatus.BENCH).count();
                    double pct = total > 0 ? Math.round(((double) alloc / total) * 1000.0) / 10.0 : 0.0;
                    return new AnalyticsDtos.DepartmentUtilizationDto(entry.getKey(), total, alloc, bench, pct);
                })
                .sorted(Comparator.comparing(AnalyticsDtos.DepartmentUtilizationDto::departmentName))
                .toList();

        List<AnalyticsDtos.SkillDemandDto> shortages = computeSkillDemandAnalysis().stream()
                .filter(s -> s.shortageGap() > 0)
                .toList();

        List<ProjectAllocationStatus> activeStatuses = List.of(ProjectAllocationStatus.APPROVED, ProjectAllocationStatus.ACTIVE);
        List<AnalyticsDtos.UpcomingProjectDemandDto> upcomingDemand = projectRepository.findAll().stream()
                .filter(p -> p.getStatus() == ProjectStatus.OPEN || p.getStatus() == ProjectStatus.STAFFING || p.getStatus() == ProjectStatus.PLANNING)
                .sorted(Comparator.comparing(Project::getStartDate))
                .map(p -> {
                    long allocated = allocationRepository.countByProjectIdAndStatusIn(p.getId(), activeStatuses);
                    long openSeats = Math.max(0, p.getRequiredEmployees() - allocated);
                    return new AnalyticsDtos.UpcomingProjectDemandDto(
                            p.getId(), p.getProjectCode(), p.getName(), p.getStartDate().toString(),
                            p.getRequiredEmployees(), allocated, openSeats, p.getPriority());
                })
                .toList();

        return new AnalyticsDtos.RmDashboardDto(
                totalWorkforce,
                benchEmployees,
                criticalCount,
                readyForDeployment,
                pendingApprovals,
                benchDurationBuckets,
                deptUtil,
                shortages,
                upcomingDemand
        );
    }

    @Transactional(readOnly = true)
    public AnalyticsDtos.PmDashboardDto getPmDashboard(String pmEmail, boolean isAdmin) {
        List<Project> managedProjects = projectRepository.findAll().stream()
                .filter(p -> isAdmin || (p.getCreatedBy() != null && p.getCreatedBy().getEmail().equalsIgnoreCase(pmEmail)))
                .toList();

        Set<Long> managedIds = managedProjects.stream().map(Project::getId).collect(Collectors.toSet());
        List<ProjectAllocationStatus> activeStatuses = List.of(ProjectAllocationStatus.APPROVED, ProjectAllocationStatus.ACTIVE);

        long totalRequired = 0;
        long totalAllocated = 0;
        long awaitingStaffing = 0;
        List<AnalyticsDtos.UpcomingProjectDemandDto> upcomingStarts = new ArrayList<>();
        List<AnalyticsDtos.ProjectSkillCoverageDto> projectCoverage = new ArrayList<>();
        Map<String, Long> skillReqCounts = new HashMap<>();

        for (Project p : managedProjects) {
            long alloc = allocationRepository.countByProjectIdAndStatusIn(p.getId(), activeStatuses);
            totalRequired += p.getRequiredEmployees();
            totalAllocated += Math.min(alloc, p.getRequiredEmployees());
            long openSeats = Math.max(0, p.getRequiredEmployees() - alloc);
            if (openSeats > 0 && (p.getStatus() == ProjectStatus.OPEN || p.getStatus() == ProjectStatus.STAFFING || p.getStatus() == ProjectStatus.PLANNING)) {
                awaitingStaffing++;
            }
            upcomingStarts.add(new AnalyticsDtos.UpcomingProjectDemandDto(
                    p.getId(), p.getProjectCode(), p.getName(), p.getStartDate().toString(),
                    p.getRequiredEmployees(), alloc, openSeats, p.getPriority()));

            List<ProjectSkillRequirement> reqs = requirementRepository.findByProjectId(p.getId());
            for (ProjectSkillRequirement r : reqs) {
                skillReqCounts.merge(r.getSkill().getName(), 1L, Long::sum);
            }
            double compPct = p.getRequiredEmployees() > 0
                    ? Math.min(100.0, Math.round(((double) alloc / p.getRequiredEmployees()) * 1000.0) / 10.0)
                    : 0.0;
            projectCoverage.add(new AnalyticsDtos.ProjectSkillCoverageDto(
                    p.getId(), p.getProjectCode(), p.getName(), reqs.size(), alloc, p.getRequiredEmployees(), compPct));
        }

        upcomingStarts.sort(Comparator.comparing(AnalyticsDtos.UpcomingProjectDemandDto::startDate));

        long openPositions = Math.max(0, totalRequired - totalAllocated);
        double completionPct = totalRequired > 0
                ? Math.round(((double) totalAllocated / totalRequired) * 1000.0) / 10.0
                : 0.0;

        long pendingRmDecision = allocationRepository.findByStatus(ProjectAllocationStatus.PENDING_APPROVAL).stream()
                .filter(a -> managedIds.contains(a.getProject().getId()))
                .count();

        List<AnalyticsDtos.NameCountDto> openSkillReqs = skillReqCounts.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .map(e -> new AnalyticsDtos.NameCountDto(e.getKey(), e.getValue()))
                .toList();

        Map<String, Long> matchDist = new LinkedHashMap<>();
        for (MatchClassification mc : MatchClassification.values()) {
            matchDist.put(mc.name(), 0L);
        }
        matchResultRepository.findAll().stream()
                .filter(m -> managedIds.contains(m.getProject().getId()))
                .forEach(m -> matchDist.merge(m.getClassification().name(), 1L, Long::sum));

        return new AnalyticsDtos.PmDashboardDto(
                managedProjects.size(),
                openPositions,
                awaitingStaffing,
                pendingRmDecision,
                completionPct,
                upcomingStarts,
                openSkillReqs,
                matchDist,
                projectCoverage
        );
    }
}
