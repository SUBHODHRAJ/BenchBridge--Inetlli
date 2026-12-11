package com.benchbridge.service;

import com.benchbridge.dto.MatchingDtos;
import com.benchbridge.entity.*;
import com.benchbridge.enums.AllocationStatus;
import com.benchbridge.enums.EligibilityStatus;
import com.benchbridge.enums.MatchClassification;
import com.benchbridge.exception.BadRequestException;
import com.benchbridge.exception.ResourceNotFoundException;
import com.benchbridge.repository.*;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class MatchingEngineService {

    private final ProjectRepository projectRepository;
    private final ProjectSkillRequirementRepository requirementRepository;
    private final EmployeeRepository employeeRepository;
    private final EmployeeSkillRepository employeeSkillRepository;
    private final MatchResultRepository matchResultRepository;
    private final SystemConfigService systemConfigService;
    private final AuditLogService auditLogService;
    private final ObjectMapper objectMapper;

    public MatchingEngineService(
            ProjectRepository projectRepository,
            ProjectSkillRequirementRepository requirementRepository,
            EmployeeRepository employeeRepository,
            EmployeeSkillRepository employeeSkillRepository,
            MatchResultRepository matchResultRepository,
            SystemConfigService systemConfigService,
            AuditLogService auditLogService,
            ObjectMapper objectMapper) {
        this.projectRepository = projectRepository;
        this.requirementRepository = requirementRepository;
        this.employeeRepository = employeeRepository;
        this.employeeSkillRepository = employeeSkillRepository;
        this.matchResultRepository = matchResultRepository;
        this.systemConfigService = systemConfigService;
        this.auditLogService = auditLogService;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public List<MatchingDtos.MatchResultDto> runMatchingForProject(Long projectId) {
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found"));
        List<ProjectSkillRequirement> requirements = requirementRepository.findByProjectId(projectId);
        if (requirements.isEmpty()) {
            throw new BadRequestException("Project has no skill requirements defined yet");
        }

        List<Employee> employees = employeeRepository.findAll();
        List<MatchingDtos.MatchResultDto> results = new ArrayList<>();

        for (Employee employee : employees) {
            // Do not recommend already allocated employees for another allocation
            if (employee.getAllocationStatus() == AllocationStatus.ALLOCATED) {
                continue;
            }
            Map<Long, Integer> empSkillMap = employeeSkillRepository.findByEmployeeId(employee.getId())
                    .stream()
                    .collect(Collectors.toMap(es -> es.getSkill().getId(), EmployeeSkill::getProficiencyLevel));

            MatchingDtos.MatchResultDto evaluated = evaluateCandidate(project, employee, requirements, empSkillMap);
            MatchResult entity = persistMatchResult(project, employee, evaluated);
            results.add(toDto(entity));
        }

        results.sort(Comparator
                .comparing((MatchingDtos.MatchResultDto r) -> r.eligibilityStatus() == EligibilityStatus.ELIGIBLE ? 0 : 1)
                .thenComparing(MatchingDtos.MatchResultDto::compatibilityScore, Comparator.reverseOrder()));

        auditLogService.log("MATCHING_RUN", "Project", projectId.toString(),
                "Executed matching engine for " + project.getProjectCode() + "; evaluated " + results.size() + " candidates");
        return results;
    }

    @Transactional(readOnly = true)
    public List<MatchingDtos.MatchResultDto> getProjectMatchResults(Long projectId) {
        return matchResultRepository.findByProjectIdOrderByCompatibilityScoreDesc(projectId)
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<MatchingDtos.MatchResultDto> getEmployeeMatchResults(Long employeeId) {
        Employee employee = employeeRepository.findById(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        List<Project> openProjects = projectRepository.findAll().stream()
                .filter(p -> p.getStatus().name().equals("OPEN") || p.getStatus().name().equals("STAFFING") || p.getStatus().name().equals("PLANNING"))
                .toList();

        Map<Long, Integer> empSkillMap = employeeSkillRepository.findByEmployeeId(employee.getId())
                .stream()
                .collect(Collectors.toMap(es -> es.getSkill().getId(), EmployeeSkill::getProficiencyLevel));

        List<MatchingDtos.MatchResultDto> computed = new ArrayList<>();
        for (Project project : openProjects) {
            List<ProjectSkillRequirement> reqs = requirementRepository.findByProjectId(project.getId());
            if (!reqs.isEmpty()) {
                computed.add(evaluateCandidate(project, employee, reqs, empSkillMap));
            }
        }
        computed.sort(Comparator.comparing(MatchingDtos.MatchResultDto::compatibilityScore).reversed());
        return computed;
    }

    @Transactional(readOnly = true)
    public MatchingDtos.MatchResultDto getMatchById(Long matchId) {
        MatchResult mr = matchResultRepository.findById(matchId)
                .orElseThrow(() -> new ResourceNotFoundException("Match result not found"));
        return toDto(mr);
    }

    /**
     * Pure deterministic rule-based evaluation used by both live matching and simulation.
     */
    public MatchingDtos.MatchResultDto evaluateCandidate(
            Project project,
            Employee employee,
            List<ProjectSkillRequirement> requirements,
            Map<Long, Integer> skillProficiencies) {

        double weightedAchieved = 0.0;
        double weightedMax = 0.0;

        List<MatchingDtos.SkillMatchDetail> matchingSkills = new ArrayList<>();
        List<MatchingDtos.SkillMatchDetail> missingSkills = new ArrayList<>();
        List<MatchingDtos.SkillMatchDetail> underdevelopedSkills = new ArrayList<>();
        List<String> mandatoryFailures = new ArrayList<>();

        for (ProjectSkillRequirement req : requirements) {
            int empProf = skillProficiencies.getOrDefault(req.getSkill().getId(), 0);
            int reqProf = req.getRequiredProficiency();
            int weight = req.getImportanceWeight();

            int cappedProf = Math.min(empProf, reqProf);
            weightedAchieved += (double) weight * cappedProf;
            weightedMax += (double) weight * reqProf;

            if (empProf == 0) {
                missingSkills.add(new MatchingDtos.SkillMatchDetail(
                        req.getSkill().getId(), req.getSkill().getName(),
                        0, reqProf, weight, req.isMandatory(), "MISSING"
                ));
                if (req.isMandatory()) {
                    mandatoryFailures.add("Missing mandatory skill: " + req.getSkill().getName() + " (required " + reqProf + "/5)");
                }
            } else if (empProf < reqProf) {
                underdevelopedSkills.add(new MatchingDtos.SkillMatchDetail(
                        req.getSkill().getId(), req.getSkill().getName(),
                        empProf, reqProf, weight, req.isMandatory(), "UNDERDEVELOPED"
                ));
                matchingSkills.add(new MatchingDtos.SkillMatchDetail(
                        req.getSkill().getId(), req.getSkill().getName(),
                        empProf, reqProf, weight, req.isMandatory(), "PARTIAL"
                ));
            } else {
                matchingSkills.add(new MatchingDtos.SkillMatchDetail(
                        req.getSkill().getId(), req.getSkill().getName(),
                        empProf, reqProf, weight, req.isMandatory(), "MATCHED"
                ));
            }
        }

        double rawScore = weightedMax > 0 ? (weightedAchieved / weightedMax) * 100.0 : 0.0;
        BigDecimal score = BigDecimal.valueOf(rawScore).setScale(2, RoundingMode.HALF_UP);

        boolean experienceMatch = employee.getYearsOfExperience().compareTo(project.getMinExperienceYears()) >= 0;
        boolean availabilityMatch = employee.getAllocationStatus() != AllocationStatus.ALLOCATED
                && employee.getAllocationStatus() != AllocationStatus.UNAVAILABLE
                && employee.getAllocationStatus() != AllocationStatus.NOTICE_PERIOD
                && (employee.getAvailabilityDate() == null || !employee.getAvailabilityDate().isAfter(project.getStartDate()));

        boolean eligible = mandatoryFailures.isEmpty() && experienceMatch && availabilityMatch;
        EligibilityStatus eligibilityStatus = eligible ? EligibilityStatus.ELIGIBLE : EligibilityStatus.NOT_ELIGIBLE;

        MatchClassification classification = eligible
                ? systemConfigService.classifyMatchScore(score)
                : MatchClassification.NOT_ELIGIBLE;

        String explanation = buildExplanation(employee, project, score, eligible, experienceMatch, availabilityMatch,
                matchingSkills, missingSkills, underdevelopedSkills, mandatoryFailures);

        return new MatchingDtos.MatchResultDto(
                null,
                project.getId(),
                project.getName(),
                project.getProjectCode(),
                employee.getId(),
                employee.getEmployeeCode(),
                employee.getFullName(),
                employee.getDepartment().getName(),
                employee.getDesignation(),
                employee.getYearsOfExperience(),
                score,
                eligibilityStatus,
                classification,
                experienceMatch,
                availabilityMatch,
                explanation,
                matchingSkills,
                missingSkills,
                underdevelopedSkills,
                mandatoryFailures,
                LocalDateTime.now()
        );
    }

    private String buildExplanation(
            Employee employee,
            Project project,
            BigDecimal score,
            boolean eligible,
            boolean experienceMatch,
            boolean availabilityMatch,
            List<MatchingDtos.SkillMatchDetail> matchingSkills,
            List<MatchingDtos.SkillMatchDetail> missingSkills,
            List<MatchingDtos.SkillMatchDetail> underdevelopedSkills,
            List<String> mandatoryFailures) {

        StringBuilder sb = new StringBuilder();
        sb.append(employee.getFullName()).append(" scored ").append(score).append("% for ").append(project.getName()).append(". ");

        if (!eligible) {
            sb.append("Marked NOT_ELIGIBLE due to: ");
            List<String> reasons = new ArrayList<>(mandatoryFailures);
            if (!experienceMatch) {
                reasons.add("experience (" + employee.getYearsOfExperience() + " yrs) below minimum (" + project.getMinExperienceYears() + " yrs)");
            }
            if (!availabilityMatch) {
                reasons.add("availability/status (" + employee.getAllocationStatus() + ", available " + employee.getAvailabilityDate() + ") does not meet project start (" + project.getStartDate() + ")");
            }
            sb.append(String.join("; ", reasons)).append(". ");
        } else {
            if (!matchingSkills.isEmpty()) {
                String strong = matchingSkills.stream()
                        .filter(s -> "MATCHED".equals(s.status()))
                        .map(s -> s.skillName() + " (" + s.employeeProficiency() + "/" + s.requiredProficiency() + ")")
                        .collect(Collectors.joining(", "));
                if (!strong.isBlank()) {
                    sb.append("Strong foundation in ").append(strong).append(". ");
                }
            }
        }

        if (!underdevelopedSkills.isEmpty() || !missingSkills.isEmpty()) {
            List<String> gaps = new ArrayList<>();
            underdevelopedSkills.forEach(s -> gaps.add(s.skillName() + " (" + s.employeeProficiency() + "/" + s.requiredProficiency() + ")"));
            missingSkills.forEach(s -> gaps.add(s.skillName() + " (Missing)"));
            sb.append("Recommended upskilling in: ").append(String.join(", ", gaps)).append(".");
        } else if (eligible) {
            sb.append("Meets all skill and experience requirements.");
        }

        return sb.toString().trim();
    }

    private MatchResult persistMatchResult(Project project, Employee employee, MatchingDtos.MatchResultDto dto) {
        MatchResult entity = matchResultRepository.findTopByProjectIdAndEmployeeIdOrderByCalculatedAtDesc(
                project.getId(), employee.getId()).orElseGet(MatchResult::new);
        entity.setProject(project);
        entity.setEmployee(employee);
        entity.setCompatibilityScore(dto.compatibilityScore());
        entity.setEligibilityStatus(dto.eligibilityStatus());
        entity.setClassification(dto.classification());
        entity.setExperienceMatch(dto.experienceMatch());
        entity.setAvailabilityMatch(dto.availabilityMatch());
        entity.setExplanation(dto.explanation());
        entity.setCalculatedAt(LocalDateTime.now());
        try {
            entity.setMatchingSkillsJson(objectMapper.writeValueAsString(dto.matchingSkills()));
            entity.setMissingSkillsJson(objectMapper.writeValueAsString(dto.missingSkills()));
            entity.setUnderdevelopedSkillsJson(objectMapper.writeValueAsString(dto.underdevelopedSkills()));
            entity.setMandatoryFailuresJson(objectMapper.writeValueAsString(dto.mandatoryFailures()));
        } catch (Exception ignored) {
        }
        return matchResultRepository.save(entity);
    }

    private MatchingDtos.MatchResultDto toDto(MatchResult entity) {
        return new MatchingDtos.MatchResultDto(
                entity.getId(),
                entity.getProject().getId(),
                entity.getProject().getName(),
                entity.getProject().getProjectCode(),
                entity.getEmployee().getId(),
                entity.getEmployee().getEmployeeCode(),
                entity.getEmployee().getFullName(),
                entity.getEmployee().getDepartment().getName(),
                entity.getEmployee().getDesignation(),
                entity.getEmployee().getYearsOfExperience(),
                entity.getCompatibilityScore(),
                entity.getEligibilityStatus(),
                entity.getClassification(),
                entity.isExperienceMatch(),
                entity.isAvailabilityMatch(),
                entity.getExplanation(),
                readSkillDetails(entity.getMatchingSkillsJson()),
                readSkillDetails(entity.getMissingSkillsJson()),
                readSkillDetails(entity.getUnderdevelopedSkillsJson()),
                readStringList(entity.getMandatoryFailuresJson()),
                entity.getCalculatedAt()
        );
    }

    private List<MatchingDtos.SkillMatchDetail> readSkillDetails(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }

    private List<String> readStringList(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }
}
