package com.benchbridge.controller;

import com.benchbridge.dto.BenchDtos;
import com.benchbridge.service.BenchService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/bench")
public class BenchController {

    private final BenchService benchService;

    public BenchController(BenchService benchService) {
        this.benchService = benchService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER')")
    public ResponseEntity<List<BenchDtos.BenchEmployeeDto>> getBenchEmployees(
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) BigDecimal minExperience,
            @RequestParam(required = false) Long skillId,
            @RequestParam(required = false, defaultValue = "durationDesc") String sortBy) {
        return ResponseEntity.ok(benchService.getBenchEmployees(departmentId, minExperience, skillId, sortBy));
    }

    @GetMapping("/analytics")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER')")
    public ResponseEntity<BenchDtos.BenchAnalyticsDto> getBenchAnalytics() {
        return ResponseEntity.ok(benchService.getBenchAnalytics());
    }

    @GetMapping("/{employeeId}/history")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<BenchDtos.BenchHistoryDto>> getBenchHistory(@PathVariable Long employeeId) {
        return ResponseEntity.ok(benchService.getBenchHistory(employeeId));
    }
}
