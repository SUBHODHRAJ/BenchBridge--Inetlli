package com.benchbridge.controller;

import com.benchbridge.dto.AnalyticsDtos;
import com.benchbridge.dto.BenchDtos;
import com.benchbridge.enums.AllocationStatus;
import com.benchbridge.service.AnalyticsService;
import com.benchbridge.service.AuditLogService;
import com.benchbridge.service.BenchService;
import com.benchbridge.service.SystemConfigService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class AnalyticsController {

    private final AnalyticsService analyticsService;
    private final BenchService benchService;
    private final AuditLogService auditLogService;
    private final SystemConfigService systemConfigService;

    public AnalyticsController(
            AnalyticsService analyticsService,
            BenchService benchService,
            AuditLogService auditLogService,
            SystemConfigService systemConfigService) {
        this.analyticsService = analyticsService;
        this.benchService = benchService;
        this.auditLogService = auditLogService;
        this.systemConfigService = systemConfigService;
    }

    @GetMapping("/analytics/overview")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER','PROJECT_MANAGER')")
    public ResponseEntity<AnalyticsDtos.OverviewAnalyticsDto> getOverview(
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) BigDecimal minExperience,
            @RequestParam(required = false) AllocationStatus status) {
        return ResponseEntity.ok(analyticsService.getOverviewAnalytics(departmentId, minExperience, status));
    }

    @GetMapping("/analytics/rm-dashboard")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER')")
    public ResponseEntity<AnalyticsDtos.RmDashboardDto> getRmDashboard() {
        return ResponseEntity.ok(analyticsService.getRmDashboard());
    }

    @GetMapping("/analytics/pm-dashboard")
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER')")
    public ResponseEntity<AnalyticsDtos.PmDashboardDto> getPmDashboard(Authentication auth) {
        boolean isAdmin = auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        return ResponseEntity.ok(analyticsService.getPmDashboard(auth.getName(), isAdmin));
    }

    @GetMapping("/analytics/bench")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER','PROJECT_MANAGER')")
    public ResponseEntity<BenchDtos.BenchAnalyticsDto> getBenchAnalytics() {
        return ResponseEntity.ok(benchService.getBenchAnalytics());
    }

    @GetMapping("/analytics/skills")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER','PROJECT_MANAGER')")
    public ResponseEntity<List<AnalyticsDtos.SkillDemandDto>> getSkillDemand() {
        return ResponseEntity.ok(analyticsService.computeSkillDemandAnalysis());
    }

    @GetMapping("/analytics/projects")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER','PROJECT_MANAGER')")
    public ResponseEntity<Map<String, Long>> getProjectAnalytics() {
        return ResponseEntity.ok(analyticsService.getOverviewAnalytics(null, null, null).projectStatusDistribution());
    }

    @GetMapping("/audit-logs")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER')")
    public ResponseEntity<Page<AnalyticsDtos.AuditLogDto>> getAuditLogs(
            @RequestParam(required = false) String entityType,
            @PageableDefault(size = 25) Pageable pageable) {
        return ResponseEntity.ok(auditLogService.getAuditLogs(entityType, pageable));
    }

    @GetMapping("/config")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER')")
    public ResponseEntity<List<AnalyticsDtos.SystemConfigDto>> getConfigs() {
        return ResponseEntity.ok(systemConfigService.getAllConfigs());
    }

    @PutMapping("/config")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<AnalyticsDtos.SystemConfigDto> updateConfig(@RequestBody Map<String, String> body) {
        String key = body.get("configKey");
        String value = body.get("configValue");
        String desc = body.get("description");
        AnalyticsDtos.SystemConfigDto updated = systemConfigService.updateConfig(key, value, desc);
        auditLogService.log("CONFIG_UPDATED", "SystemConfiguration", key, "Updated " + key + " = " + value);
        return ResponseEntity.ok(updated);
    }
}
