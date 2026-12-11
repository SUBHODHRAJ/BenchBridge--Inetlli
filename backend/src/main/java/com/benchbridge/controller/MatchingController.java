package com.benchbridge.controller;

import com.benchbridge.dto.MatchingDtos;
import com.benchbridge.entity.Project;
import com.benchbridge.exception.ResourceNotFoundException;
import com.benchbridge.repository.ProjectRepository;
import com.benchbridge.service.AnalyticsService;
import com.benchbridge.service.MatchingEngineService;
import com.benchbridge.service.ProjectService;
import com.benchbridge.service.SimulationService;
import com.benchbridge.service.SkillGapService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
public class MatchingController {

    private final MatchingEngineService matchingEngineService;
    private final SkillGapService skillGapService;
    private final SimulationService simulationService;
    private final AnalyticsService analyticsService;
    private final ProjectRepository projectRepository;
    private final ProjectService projectService;

    public MatchingController(
            MatchingEngineService matchingEngineService,
            SkillGapService skillGapService,
            SimulationService simulationService,
            AnalyticsService analyticsService,
            ProjectRepository projectRepository,
            ProjectService projectService) {
        this.matchingEngineService = matchingEngineService;
        this.skillGapService = skillGapService;
        this.simulationService = simulationService;
        this.analyticsService = analyticsService;
        this.projectRepository = projectRepository;
        this.projectService = projectService;
    }

    @PostMapping("/matching/projects/{projectId}")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER','PROJECT_MANAGER')")
    public ResponseEntity<List<MatchingDtos.MatchResultDto>> runMatching(@PathVariable Long projectId, Authentication auth) {
        verifyPmAccess(projectId, auth);
        return ResponseEntity.ok(matchingEngineService.runMatchingForProject(projectId));
    }

    @GetMapping("/matching/projects/{projectId}/results")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER','PROJECT_MANAGER')")
    public ResponseEntity<List<MatchingDtos.MatchResultDto>> getProjectMatches(@PathVariable Long projectId, Authentication auth) {
        verifyPmAccess(projectId, auth);
        return ResponseEntity.ok(matchingEngineService.getProjectMatchResults(projectId));
    }

    @GetMapping("/matching/employees/{employeeId}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<MatchingDtos.MatchResultDto>> getEmployeeMatches(@PathVariable Long employeeId) {
        return ResponseEntity.ok(matchingEngineService.getEmployeeMatchResults(employeeId));
    }

    @GetMapping("/matching/{matchId}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<MatchingDtos.MatchResultDto> getMatchById(@PathVariable Long matchId) {
        return ResponseEntity.ok(matchingEngineService.getMatchById(matchId));
    }

    @GetMapping("/skill-gaps/employee/{employeeId}/project/{projectId}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<MatchingDtos.SkillGapReportDto> getSkillGaps(
            @PathVariable Long employeeId,
            @PathVariable Long projectId) {
        return ResponseEntity.ok(skillGapService.analyzeSkillGaps(employeeId, projectId));
    }

    @PostMapping("/simulation/project-readiness")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER','PROJECT_MANAGER','EMPLOYEE')")
    public ResponseEntity<MatchingDtos.SimulationResponse> simulateReadiness(
            @Valid @RequestBody MatchingDtos.SimulationRequest request) {
        return ResponseEntity.ok(simulationService.simulateProjectReadiness(request));
    }

    @PostMapping("/simulation/what-if-team")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER','PROJECT_MANAGER')")
    public ResponseEntity<MatchingDtos.WhatIfAllocationResponse> evaluateWhatIfTeam(
            @Valid @RequestBody MatchingDtos.WhatIfAllocationRequest request,
            Authentication auth) {
        verifyPmAccess(request.projectId(), auth);
        return ResponseEntity.ok(analyticsService.evaluateWhatIfTeam(request));
    }

    private void verifyPmAccess(Long projectId, Authentication auth) {
        boolean isPm = auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_PROJECT_MANAGER"));
        if (isPm) {
            Project project = projectRepository.findById(projectId)
                    .orElseThrow(() -> new ResourceNotFoundException("Project not found"));
            projectService.verifyProjectOwnership(project, auth.getName(), true);
        }
    }
}
