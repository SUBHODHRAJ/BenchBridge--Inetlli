package com.benchbridge;

import com.benchbridge.dto.MatchingDtos;
import com.benchbridge.entity.*;
import com.benchbridge.enums.AllocationStatus;
import com.benchbridge.enums.EligibilityStatus;
import com.benchbridge.enums.MatchClassification;
import com.benchbridge.repository.*;
import com.benchbridge.service.AuditLogService;
import com.benchbridge.service.MatchingEngineService;
import com.benchbridge.service.SystemConfigService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;

@ExtendWith(MockitoExtension.class)
class MatchingEngineServiceTest {

    @Mock private ProjectRepository projectRepository;
    @Mock private ProjectSkillRequirementRepository requirementRepository;
    @Mock private EmployeeRepository employeeRepository;
    @Mock private EmployeeSkillRepository employeeSkillRepository;
    @Mock private MatchResultRepository matchResultRepository;
    @Mock private SystemConfigurationRepository systemConfigurationRepository;
    @Mock private AuditLogRepository auditLogRepository;

    private MatchingEngineService matchingEngineService;

    private Project project;
    private Employee employee;
    private Skill javaSkill;
    private Skill springSkill;
    private Skill awsSkill;

    @BeforeEach
    void setUp() {
        lenient().when(systemConfigurationRepository.findByConfigKey(anyString())).thenReturn(Optional.empty());
        SystemConfigService systemConfigService = new SystemConfigService(systemConfigurationRepository);
        AuditLogService auditLogService = new AuditLogService(auditLogRepository);
        matchingEngineService = new MatchingEngineService(
                projectRepository, requirementRepository, employeeRepository,
                employeeSkillRepository, matchResultRepository, systemConfigService,
                auditLogService, new ObjectMapper()
        );

        Department dept = new Department("Engineering", "ENG", "Core");
        dept.setId(1L);

        project = new Project();
        project.setId(10L);
        project.setProjectCode("PRJ-101");
        project.setName("Java Modernization");
        project.setStartDate(LocalDate.now().plusDays(10));
        project.setMinExperienceYears(new BigDecimal("3.0"));

        employee = new Employee();
        employee.setId(20L);
        employee.setEmployeeCode("EMP-001");
        employee.setFullName("Aarav Sharma");
        employee.setDepartment(dept);
        employee.setDesignation("Senior Dev");
        employee.setYearsOfExperience(new BigDecimal("5.0"));
        employee.setAllocationStatus(AllocationStatus.BENCH);
        employee.setAvailabilityDate(LocalDate.now());

        javaSkill = new Skill("Java", "Backend", "");
        javaSkill.setId(1L);
        springSkill = new Skill("Spring Boot", "Backend", "");
        springSkill.setId(2L);
        awsSkill = new Skill("AWS", "Cloud", "");
        awsSkill.setId(3L);
    }

    private List<ProjectSkillRequirement> buildRequirements() {
        ProjectSkillRequirement r1 = new ProjectSkillRequirement();
        r1.setSkill(javaSkill);
        r1.setRequiredProficiency(4);
        r1.setImportanceWeight(50);
        r1.setMandatory(true);

        ProjectSkillRequirement r2 = new ProjectSkillRequirement();
        r2.setSkill(springSkill);
        r2.setRequiredProficiency(4);
        r2.setImportanceWeight(30);
        r2.setMandatory(false);

        ProjectSkillRequirement r3 = new ProjectSkillRequirement();
        r3.setSkill(awsSkill);
        r3.setRequiredProficiency(4);
        r3.setImportanceWeight(20);
        r3.setMandatory(false);

        return List.of(r1, r2, r3);
    }

    @Test
    void evaluateCandidate_exactWeightedScoreAndEligible() {
        // Java 4/4 (50*4=200), Spring 4/4 (30*4=120), AWS 0/4 (0) -> 320 / 400 = 80.00%
        MatchingDtos.MatchResultDto result = matchingEngineService.evaluateCandidate(
                project, employee, buildRequirements(), Map.of(1L, 4, 2L, 4));

        assertEquals(EligibilityStatus.ELIGIBLE, result.eligibilityStatus());
        assertEquals(new BigDecimal("80.00"), result.compatibilityScore());
        assertEquals(1, result.missingSkills().size());
        assertTrue(result.mandatoryFailures().isEmpty());
    }

    @Test
    void evaluateCandidate_missingMandatorySkill_marksNotEligible() {
        // Missing Java (mandatory)
        MatchingDtos.MatchResultDto result = matchingEngineService.evaluateCandidate(
                project, employee, buildRequirements(), Map.of(2L, 4, 3L, 4));

        assertEquals(EligibilityStatus.NOT_ELIGIBLE, result.eligibilityStatus());
        assertEquals(MatchClassification.NOT_ELIGIBLE, result.classification());
        assertFalse(result.mandatoryFailures().isEmpty());
    }

    @Test
    void evaluateCandidate_insufficientExperience_marksNotEligible() {
        employee.setYearsOfExperience(new BigDecimal("1.5"));
        MatchingDtos.MatchResultDto result = matchingEngineService.evaluateCandidate(
                project, employee, buildRequirements(), Map.of(1L, 5, 2L, 5, 3L, 5));

        assertEquals(EligibilityStatus.NOT_ELIGIBLE, result.eligibilityStatus());
        assertFalse(result.experienceMatch());
    }

    @Test
    void evaluateCandidate_unavailableBeforeStartDate_marksNotEligible() {
        employee.setAvailabilityDate(LocalDate.now().plusDays(30));
        MatchingDtos.MatchResultDto result = matchingEngineService.evaluateCandidate(
                project, employee, buildRequirements(), Map.of(1L, 5, 2L, 5, 3L, 5));

        assertEquals(EligibilityStatus.NOT_ELIGIBLE, result.eligibilityStatus());
        assertFalse(result.availabilityMatch());
    }
}
