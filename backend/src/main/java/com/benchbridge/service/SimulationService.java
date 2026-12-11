package com.benchbridge.service;

import com.benchbridge.dto.MatchingDtos;
import com.benchbridge.entity.Employee;
import com.benchbridge.entity.EmployeeSkill;
import com.benchbridge.entity.Project;
import com.benchbridge.entity.ProjectSkillRequirement;
import com.benchbridge.exception.ResourceNotFoundException;
import com.benchbridge.repository.EmployeeRepository;
import com.benchbridge.repository.EmployeeSkillRepository;
import com.benchbridge.repository.ProjectRepository;
import com.benchbridge.repository.ProjectSkillRequirementRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class SimulationService {

    private final EmployeeRepository employeeRepository;
    private final ProjectRepository projectRepository;
    private final ProjectSkillRequirementRepository requirementRepository;
    private final EmployeeSkillRepository employeeSkillRepository;
    private final MatchingEngineService matchingEngineService;

    public SimulationService(
            EmployeeRepository employeeRepository,
            ProjectRepository projectRepository,
            ProjectSkillRequirementRepository requirementRepository,
            EmployeeSkillRepository employeeSkillRepository,
            MatchingEngineService matchingEngineService) {
        this.employeeRepository = employeeRepository;
        this.projectRepository = projectRepository;
        this.requirementRepository = requirementRepository;
        this.employeeSkillRepository = employeeSkillRepository;
        this.matchingEngineService = matchingEngineService;
    }

    @Transactional(readOnly = true)
    public MatchingDtos.SimulationResponse simulateProjectReadiness(MatchingDtos.SimulationRequest request) {
        Employee employee = employeeRepository.findById(request.employeeId())
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        Project project = projectRepository.findById(request.projectId())
                .orElseThrow(() -> new ResourceNotFoundException("Project not found"));
        List<ProjectSkillRequirement> requirements = requirementRepository.findByProjectId(project.getId());

        Map<Long, Integer> currentSkills = employeeSkillRepository.findByEmployeeId(employee.getId()).stream()
                .collect(Collectors.toMap(es -> es.getSkill().getId(), EmployeeSkill::getProficiencyLevel));

        MatchingDtos.MatchResultDto currentMatch = matchingEngineService.evaluateCandidate(
                project, employee, requirements, currentSkills);

        // Clone map and apply simulated improvements without persisting to employee profile
        Map<Long, Integer> projectedSkills = new HashMap<>(currentSkills);
        if (request.simulatedImprovements() != null) {
            for (MatchingDtos.SimulatedSkillImprovement imp : request.simulatedImprovements()) {
                projectedSkills.put(imp.skillId(), imp.simulatedProficiency());
            }
        }

        MatchingDtos.MatchResultDto projectedMatch = matchingEngineService.evaluateCandidate(
                project, employee, requirements, projectedSkills);

        BigDecimal delta = projectedMatch.compatibilityScore().subtract(currentMatch.compatibilityScore());

        List<MatchingDtos.SkillMatchDetail> breakdown = new ArrayList<>();
        breakdown.addAll(projectedMatch.matchingSkills());
        breakdown.addAll(projectedMatch.missingSkills());

        String summary = String.format(
                "Simulated training increases %s's projected readiness for %s from %s%% (%s) to %s%% (%s), a +%s%% improvement. Actual employee profile remains unchanged.",
                employee.getFullName(),
                project.getName(),
                currentMatch.compatibilityScore(),
                currentMatch.classification(),
                projectedMatch.compatibilityScore(),
                projectedMatch.classification(),
                delta
        );

        return new MatchingDtos.SimulationResponse(
                employee.getId(),
                employee.getFullName(),
                project.getId(),
                project.getName(),
                currentMatch.compatibilityScore(),
                currentMatch.eligibilityStatus(),
                currentMatch.classification(),
                projectedMatch.compatibilityScore(),
                projectedMatch.eligibilityStatus(),
                projectedMatch.classification(),
                delta,
                breakdown,
                summary
        );
    }
}
