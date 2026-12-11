package com.benchbridge.service;

import com.benchbridge.dto.MatchingDtos;
import com.benchbridge.entity.*;
import com.benchbridge.enums.GapSeverity;
import com.benchbridge.exception.ResourceNotFoundException;
import com.benchbridge.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class SkillGapService {

    private final EmployeeRepository employeeRepository;
    private final ProjectRepository projectRepository;
    private final ProjectSkillRequirementRepository requirementRepository;
    private final EmployeeSkillRepository employeeSkillRepository;
    private final SkillGapRepository skillGapRepository;

    public SkillGapService(
            EmployeeRepository employeeRepository,
            ProjectRepository projectRepository,
            ProjectSkillRequirementRepository requirementRepository,
            EmployeeSkillRepository employeeSkillRepository,
            SkillGapRepository skillGapRepository) {
        this.employeeRepository = employeeRepository;
        this.projectRepository = projectRepository;
        this.requirementRepository = requirementRepository;
        this.employeeSkillRepository = employeeSkillRepository;
        this.skillGapRepository = skillGapRepository;
    }

    @Transactional
    public MatchingDtos.SkillGapReportDto analyzeSkillGaps(Long employeeId, Long projectId) {
        Employee employee = employeeRepository.findById(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found"));
        List<ProjectSkillRequirement> requirements = requirementRepository.findByProjectId(projectId);

        Map<Long, Integer> empSkills = employeeSkillRepository.findByEmployeeId(employeeId).stream()
                .collect(Collectors.toMap(es -> es.getSkill().getId(), EmployeeSkill::getProficiencyLevel));

        skillGapRepository.deleteByEmployeeIdAndProjectId(employeeId, projectId);
        skillGapRepository.flush();

        List<ProjectSkillRequirement> sortedReqs = new ArrayList<>(requirements);
        sortedReqs.sort(Comparator
                .comparing(ProjectSkillRequirement::isMandatory).reversed()
                .thenComparing(ProjectSkillRequirement::getImportanceWeight, Comparator.reverseOrder()));

        List<MatchingDtos.SkillGapItemDto> gapItems = new ArrayList<>();
        int rank = 1;
        int gapsCount = 0;
        int mandatoryGapsCount = 0;

        for (ProjectSkillRequirement req : sortedReqs) {
            int current = empSkills.getOrDefault(req.getSkill().getId(), 0);
            int required = req.getRequiredProficiency();
            GapSeverity severity = calculateSeverity(current, required, req.isMandatory());

            if (severity != GapSeverity.NONE) {
                gapsCount++;
                if (req.isMandatory()) {
                    mandatoryGapsCount++;
                }
            }

            SkillGap entity = new SkillGap();
            entity.setEmployee(employee);
            entity.setProject(project);
            entity.setSkill(req.getSkill());
            entity.setCurrentProficiency(current);
            entity.setRequiredProficiency(required);
            entity.setGapSeverity(severity);
            entity.setMandatory(req.isMandatory());
            entity.setImportanceWeight(req.getImportanceWeight());
            entity.setPriorityRank(rank);
            entity.setAnalyzedAt(LocalDateTime.now());
            SkillGap saved = skillGapRepository.save(entity);

            gapItems.add(new MatchingDtos.SkillGapItemDto(
                    saved.getId(),
                    req.getSkill().getId(),
                    req.getSkill().getName(),
                    req.getSkill().getCategory(),
                    current,
                    required,
                    severity,
                    req.isMandatory(),
                    req.getImportanceWeight(),
                    rank
            ));
            rank++;
        }

        return new MatchingDtos.SkillGapReportDto(
                employee.getId(),
                employee.getFullName(),
                project.getId(),
                project.getName(),
                requirements.size(),
                gapsCount,
                mandatoryGapsCount,
                gapItems
        );
    }

    public GapSeverity calculateSeverity(int current, int required, boolean mandatory) {
        int diff = required - current;
        if (diff <= 0) {
            return GapSeverity.NONE;
        }
        if (mandatory && current == 0) {
            return GapSeverity.CRITICAL;
        }
        if (diff >= 3 || (mandatory && diff >= 2)) {
            return GapSeverity.HIGH;
        }
        if (diff == 2) {
            return GapSeverity.MEDIUM;
        }
        return GapSeverity.LOW;
    }
}
