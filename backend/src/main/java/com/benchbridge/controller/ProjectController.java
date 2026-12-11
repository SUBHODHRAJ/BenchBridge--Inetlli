package com.benchbridge.controller;

import com.benchbridge.dto.ProjectDtos;
import com.benchbridge.enums.ProjectStatus;
import com.benchbridge.service.ProjectService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/projects")
public class ProjectController {

    private final ProjectService projectService;

    public ProjectController(ProjectService projectService) {
        this.projectService = projectService;
    }

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Page<ProjectDtos.ProjectDto>> getProjects(
            @RequestParam(required = false) ProjectStatus status,
            @RequestParam(required = false) String domain,
            @RequestParam(required = false) String priority,
            @RequestParam(required = false, defaultValue = "false") boolean mineOnly,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20, sort = "startDate") Pageable pageable,
            Authentication auth) {
        String creatorEmail = mineOnly ? auth.getName() : null;
        return ResponseEntity.ok(projectService.searchProjects(status, domain, priority, creatorEmail, search, pageable));
    }

    @GetMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ProjectDtos.ProjectDto> getProject(@PathVariable Long id) {
        return ResponseEntity.ok(projectService.getProjectById(id));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER','RESOURCE_MANAGER')")
    public ResponseEntity<ProjectDtos.ProjectDto> createProject(
            @Valid @RequestBody ProjectDtos.CreateProjectRequest request,
            Authentication auth) {
        return ResponseEntity.status(HttpStatus.CREATED).body(projectService.createProject(request, auth.getName()));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER','RESOURCE_MANAGER')")
    public ResponseEntity<ProjectDtos.ProjectDto> updateProject(
            @PathVariable Long id,
            @Valid @RequestBody ProjectDtos.CreateProjectRequest request,
            Authentication auth) {
        return ResponseEntity.ok(projectService.updateProject(id, request, auth.getName(), isProjectManager(auth)));
    }

    @PostMapping("/{id}/requirements")
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER','RESOURCE_MANAGER')")
    public ResponseEntity<ProjectDtos.ProjectDto> updateRequirements(
            @PathVariable Long id,
            @Valid @RequestBody ProjectDtos.UpdateProjectRequirementsRequest request,
            Authentication auth) {
        return ResponseEntity.ok(projectService.updateProjectRequirements(id, request, auth.getName(), isProjectManager(auth)));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER')")
    public ResponseEntity<Void> deleteProject(@PathVariable Long id, Authentication auth) {
        projectService.deleteProject(id, auth.getName(), isProjectManager(auth));
        return ResponseEntity.noContent().build();
    }

    private boolean isProjectManager(Authentication auth) {
        return auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_PROJECT_MANAGER"));
    }
}
