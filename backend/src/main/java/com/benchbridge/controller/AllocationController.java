package com.benchbridge.controller;

import com.benchbridge.dto.AllocationDtos;
import com.benchbridge.service.AllocationService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/allocations")
public class AllocationController {

    private final AllocationService allocationService;

    public AllocationController(AllocationService allocationService) {
        this.allocationService = allocationService;
    }

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<AllocationDtos.AllocationDto>> getAllocations(
            @RequestParam(required = false) Long projectId,
            @RequestParam(required = false) Long employeeId) {
        return ResponseEntity.ok(allocationService.getAllAllocations(projectId, employeeId));
    }

    @GetMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<AllocationDtos.AllocationDto> getAllocation(@PathVariable Long id) {
        return ResponseEntity.ok(allocationService.getAllocationById(id));
    }

    @GetMapping("/{id}/history")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<AllocationDtos.AllocationHistoryDto>> getHistory(@PathVariable Long id) {
        return ResponseEntity.ok(allocationService.getAllocationHistory(id));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER','PROJECT_MANAGER')")
    public ResponseEntity<AllocationDtos.AllocationDto> createAllocation(
            @Valid @RequestBody AllocationDtos.CreateAllocationRequest request,
            Authentication auth) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(allocationService.createAllocationRequest(request, auth.getName(), isProjectManager(auth)));
    }

    @PutMapping("/{id}/submit")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER','PROJECT_MANAGER')")
    public ResponseEntity<AllocationDtos.AllocationDto> submitAllocation(
            @PathVariable Long id,
            Authentication auth) {
        return ResponseEntity.ok(allocationService.submitAllocation(id, auth.getName(), isProjectManager(auth)));
    }

    @PutMapping("/{id}/approve")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER')")
    public ResponseEntity<AllocationDtos.AllocationDto> approveAllocation(
            @PathVariable Long id,
            @RequestBody(required = false) AllocationDtos.AllocationActionRequest body,
            Authentication auth) {
        String remarks = body != null ? body.remarks() : null;
        return ResponseEntity.ok(allocationService.approveAllocation(id, remarks, auth.getName()));
    }

    @PutMapping("/{id}/reject")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER')")
    public ResponseEntity<AllocationDtos.AllocationDto> rejectAllocation(
            @PathVariable Long id,
            @RequestBody(required = false) AllocationDtos.AllocationActionRequest body,
            Authentication auth) {
        String remarks = body != null ? body.remarks() : null;
        return ResponseEntity.ok(allocationService.rejectAllocation(id, remarks, auth.getName()));
    }

    @PutMapping("/{id}/cancel")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER','PROJECT_MANAGER')")
    public ResponseEntity<AllocationDtos.AllocationDto> cancelAllocation(
            @PathVariable Long id,
            @RequestBody(required = false) AllocationDtos.AllocationActionRequest body,
            Authentication auth) {
        String remarks = body != null ? body.remarks() : null;
        return ResponseEntity.ok(allocationService.cancelAllocation(id, remarks, auth.getName(), isProjectManager(auth)));
    }

    private boolean isProjectManager(Authentication auth) {
        return auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_PROJECT_MANAGER"));
    }
}
