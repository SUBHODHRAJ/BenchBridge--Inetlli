package com.benchbridge;

import com.benchbridge.entity.*;
import com.benchbridge.enums.*;
import com.benchbridge.repository.*;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class BenchBridgeIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private RoleRepository roleRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private DepartmentRepository departmentRepository;
    @Autowired private EmployeeRepository employeeRepository;
    @Autowired private SkillRepository skillRepository;
    @Autowired private LearningResourceRepository resourceRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    private Long employeeId;
    private Long javaSkillId;
    private Long springSkillId;
    private Long awsSkillId;

    @BeforeEach
    void setupTestData() {
        if (userRepository.count() > 0) {
            employeeId = employeeRepository.findAll().get(0).getId();
            javaSkillId = skillRepository.findByNameIgnoreCase("Java").orElseThrow().getId();
            springSkillId = skillRepository.findByNameIgnoreCase("Spring Boot").orElseThrow().getId();
            awsSkillId = skillRepository.findByNameIgnoreCase("AWS").orElseThrow().getId();
            return;
        }

        Role empRole = roleRepository.save(new Role(RoleName.EMPLOYEE));
        Role rmRole = roleRepository.save(new Role(RoleName.RESOURCE_MANAGER));
        Role pmRole = roleRepository.save(new Role(RoleName.PROJECT_MANAGER));
        roleRepository.save(new Role(RoleName.ADMIN));

        String pwd = passwordEncoder.encode("TestPass@123");
        User empUser = userRepository.save(new User("emp@test.io", pwd, "Test Employee", empRole));
        userRepository.save(new User("rm@test.io", pwd, "Test RM", rmRole));
        userRepository.save(new User("pm@test.io", pwd, "Test PM", pmRole));

        Department dept = departmentRepository.save(new Department("Engineering", "ENG", "Eng"));
        Employee emp = new Employee();
        emp.setUser(empUser);
        emp.setEmployeeCode("EMP-T1");
        emp.setFullName("Test Employee");
        emp.setEmail("emp@test.io");
        emp.setDepartment(dept);
        emp.setDesignation("Developer");
        emp.setYearsOfExperience(new BigDecimal("4.0"));
        emp.setAllocationStatus(AllocationStatus.BENCH);
        emp.setBenchStartDate(LocalDate.now().minusDays(20));
        emp.setAvailabilityDate(LocalDate.now());
        employeeId = employeeRepository.save(emp).getId();

        Skill s1 = skillRepository.save(new Skill("Java", "Backend", "Java"));
        Skill s2 = skillRepository.save(new Skill("Spring Boot", "Backend", "Spring"));
        Skill s3 = skillRepository.save(new Skill("AWS", "Cloud", "AWS"));
        javaSkillId = s1.getId();
        springSkillId = s2.getId();
        awsSkillId = s3.getId();

        LearningResource lr = new LearningResource();
        lr.setTitle("AWS Foundations");
        lr.setSkill(s3);
        lr.setResourceType(ResourceType.COURSE);
        lr.setDifficultyLevel(DifficultyLevel.BEGINNER);
        lr.setEstimatedHours(10);
        lr.setResourceUrl("https://aws.amazon.com/training/");
        resourceRepository.save(lr);
    }

    private String loginAndGetToken(String email, String password) throws Exception {
        String body = String.format("{\"email\":\"%s\",\"password\":\"%s\"}", email, password);
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode node = objectMapper.readTree(res.getResponse().getContentAsString());
        return node.get("token").asText();
    }

    @Test
    void fullEndToEndWorkflow_fromSkillUpdateToAllocationApproval() throws Exception {
        // 1. Unauthenticated request returns 401
        mockMvc.perform(get("/api/projects")).andExpect(status().isUnauthorized());

        String empToken = loginAndGetToken("emp@test.io", "TestPass@123");
        String pmToken = loginAndGetToken("pm@test.io", "TestPass@123");
        String rmToken = loginAndGetToken("rm@test.io", "TestPass@123");

        // 2. Employee adds Java and Spring Boot skills
        mockMvc.perform(post("/api/employees/" + employeeId + "/skills")
                        .header("Authorization", "Bearer " + empToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"skillId\":" + javaSkillId + ",\"proficiencyLevel\":5,\"yearsOfExperience\":4.0}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/employees/" + employeeId + "/skills")
                        .header("Authorization", "Bearer " + empToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"skillId\":" + springSkillId + ",\"proficiencyLevel\":4,\"yearsOfExperience\":3.0}"))
                .andExpect(status().isCreated());

        // Duplicate skill is rejected
        mockMvc.perform(post("/api/employees/" + employeeId + "/skills")
                        .header("Authorization", "Bearer " + empToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"skillId\":" + javaSkillId + ",\"proficiencyLevel\":5,\"yearsOfExperience\":4.0}"))
                .andExpect(status().isBadRequest());

        // 3. Employee cannot create a project (RBAC check -> 403)
        mockMvc.perform(post("/api/projects")
                        .header("Authorization", "Bearer " + empToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"projectCode\":\"PRJ-X\",\"name\":\"X\",\"clientName\":\"C\",\"technologyDomain\":\"Java\",\"startDate\":\"2026-12-20\",\"requiredEmployees\":1,\"minExperienceYears\":2.0,\"locationMode\":\"REMOTE\",\"priority\":\"HIGH\"}"))
                .andExpect(status().isForbidden());

        // 4. PM creates project with weights summing to 100%
        String projectPayload = String.format("""
                {
                  "projectCode": "PRJ-E2E",
                  "name": "E2E Java Cloud",
                  "clientName": "Acme Corp",
                  "description": "Test project",
                  "technologyDomain": "Java Backend",
                  "startDate": "%s",
                  "requiredEmployees": 2,
                  "minExperienceYears": 3.0,
                  "locationMode": "HYBRID",
                  "priority": "HIGH",
                  "requirements": [
                    {"skillId": %d, "requiredProficiency": 4, "importanceWeight": 40, "mandatory": true, "minYearsExperience": 2.0},
                    {"skillId": %d, "requiredProficiency": 4, "importanceWeight": 35, "mandatory": true, "minYearsExperience": 2.0},
                    {"skillId": %d, "requiredProficiency": 3, "importanceWeight": 25, "mandatory": false, "minYearsExperience": 1.0}
                  ]
                }
                """, LocalDate.now().plusDays(5), javaSkillId, springSkillId, awsSkillId);

        MvcResult projRes = mockMvc.perform(post("/api/projects")
                        .header("Authorization", "Bearer " + pmToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(projectPayload))
                .andExpect(status().isCreated())
                .andReturn();
        long projectId = objectMapper.readTree(projRes.getResponse().getContentAsString()).get("id").asLong();

        // 5. RM runs matching
        mockMvc.perform(post("/api/matching/projects/" + projectId)
                        .header("Authorization", "Bearer " + rmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].eligibilityStatus").value("ELIGIBLE"))
                .andExpect(jsonPath("$[0].compatibilityScore").value(greaterThan(70.0)));

        // 6. Skill gap & Learning path generation
        mockMvc.perform(get("/api/skill-gaps/employee/" + employeeId + "/project/" + projectId)
                        .header("Authorization", "Bearer " + rmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.gapsCount").value(1));

        mockMvc.perform(post("/api/learning/paths")
                        .header("Authorization", "Bearer " + empToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"employeeId\":" + employeeId + ",\"targetProjectId\":" + projectId + "}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.items", hasSize(1)));

        // 7. Readiness simulation projects 100% when AWS=3
        mockMvc.perform(post("/api/simulation/project-readiness")
                        .header("Authorization", "Bearer " + rmToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"employeeId\":" + employeeId + ",\"projectId\":" + projectId + ",\"simulatedImprovements\":[{\"skillId\":" + awsSkillId + ",\"simulatedProficiency\":3}]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.projectedScore").value(100.0));

        // 8. RM creates allocation and approves it -> Employee becomes ALLOCATED
        MvcResult allocRes = mockMvc.perform(post("/api/allocations")
                        .header("Authorization", "Bearer " + rmToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"projectId\":" + projectId + ",\"employeeId\":" + employeeId + ",\"allocationPercentage\":100}"))
                .andExpect(status().isCreated())
                .andReturn();
        long allocId = objectMapper.readTree(allocRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(put("/api/allocations/" + allocId + "/approve")
                        .header("Authorization", "Bearer " + rmToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"remarks\":\"Approved in E2E test\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"));

        mockMvc.perform(get("/api/employees/" + employeeId)
                        .header("Authorization", "Bearer " + rmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.allocationStatus").value("ALLOCATED"));

        // 9. Analytics endpoint returns real counts
        mockMvc.perform(get("/api/analytics/overview")
                        .header("Authorization", "Bearer " + rmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.allocatedEmployees").value(1));
    }

    @Test
    void roleSeparation_enforcesRmAndPmBoundaries() throws Exception {
        String pmToken = loginAndGetToken("pm@test.io", "TestPass@123");
        String rmToken = loginAndGetToken("rm@test.io", "TestPass@123");

        // PM is blocked from Bench Management, Audit Logs, Users, Employee writes, and RM Dashboard
        mockMvc.perform(get("/api/bench").header("Authorization", "Bearer " + pmToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/audit-logs").header("Authorization", "Bearer " + pmToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/users").header("Authorization", "Bearer " + pmToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/employees/" + employeeId + "/skills")
                        .header("Authorization", "Bearer " + pmToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"skillId\":" + awsSkillId + ",\"proficiencyLevel\":3,\"yearsOfExperience\":1.0}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/analytics/rm-dashboard").header("Authorization", "Bearer " + pmToken))
                .andExpect(status().isForbidden());

        // PM can access PM Dashboard; RM can access RM Dashboard & Audit Logs
        mockMvc.perform(get("/api/analytics/pm-dashboard").header("Authorization", "Bearer " + pmToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/analytics/rm-dashboard").header("Authorization", "Bearer " + rmToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/audit-logs").header("Authorization", "Bearer " + rmToken))
                .andExpect(status().isOk());
    }
}
