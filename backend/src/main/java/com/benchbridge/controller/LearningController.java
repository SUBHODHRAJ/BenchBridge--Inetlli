package com.benchbridge.controller;

import com.benchbridge.dto.LearningDtos;
import com.benchbridge.service.LearningService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/learning")
public class LearningController {

    private final LearningService learningService;

    public LearningController(LearningService learningService) {
        this.learningService = learningService;
    }

    @GetMapping("/resources")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<LearningDtos.LearningResourceDto>> getResources(
            @RequestParam(required = false) Long skillId) {
        return ResponseEntity.ok(learningService.getAllResources(skillId));
    }

    @PostMapping("/resources")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER')")
    public ResponseEntity<LearningDtos.LearningResourceDto> createResource(
            @Valid @RequestBody LearningDtos.CreateLearningResourceRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(learningService.createResource(request));
    }

    @PostMapping("/paths")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<LearningDtos.LearningPathDto> generatePath(
            @Valid @RequestBody LearningDtos.GenerateLearningPathRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(learningService.generateLearningPath(request));
    }

    @GetMapping("/paths/{employeeId}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<LearningDtos.LearningPathDto>> getEmployeePaths(@PathVariable Long employeeId) {
        return ResponseEntity.ok(learningService.getEmployeeLearningPaths(employeeId));
    }

    @PutMapping("/progress/{id}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<LearningDtos.LearningPathItemDto> updateProgress(
            @PathVariable Long id,
            @Valid @RequestBody LearningDtos.UpdateLearningProgressRequest request,
            Authentication auth) {
        boolean isEmployeeSelf = auth.getAuthorities().stream()
                .allMatch(a -> a.getAuthority().equals("ROLE_EMPLOYEE"));
        return ResponseEntity.ok(learningService.updateProgress(id, request, auth.getName(), isEmployeeSelf));
    }
}
