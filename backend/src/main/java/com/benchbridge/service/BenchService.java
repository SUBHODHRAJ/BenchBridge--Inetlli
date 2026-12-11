package com.benchbridge.service;

import com.benchbridge.dto.BenchDtos;
import com.benchbridge.entity.Employee;
import com.benchbridge.enums.AllocationStatus;
import com.benchbridge.enums.BenchRiskLevel;
import com.benchbridge.repository.BenchHistoryRepository;
import com.benchbridge.repository.EmployeeRepository;
import com.benchbridge.repository.EmployeeSkillRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;

@Service
public class BenchService {

    private final EmployeeRepository employeeRepository;
    private final EmployeeSkillRepository employeeSkillRepository;
    private final BenchHistoryRepository benchHistoryRepository;
    private final EmployeeService employeeService;
    private final SystemConfigService systemConfigService;

    public BenchService(
            EmployeeRepository employeeRepository,
            EmployeeSkillRepository employeeSkillRepository,
            BenchHistoryRepository benchHistoryRepository,
            EmployeeService employeeService,
            SystemConfigService systemConfigService) {
        this.employeeRepository = employeeRepository;
        this.employeeSkillRepository = employeeSkillRepository;
        this.benchHistoryRepository = benchHistoryRepository;
        this.employeeService = employeeService;
        this.systemConfigService = systemConfigService;
    }

    @Transactional(readOnly = true)
    public List<BenchDtos.BenchEmployeeDto> getBenchEmployees(
            Long departmentId, BigDecimal minExperience, Long skillId, String sortBy) {
        List<Employee> benchList = employeeRepository.findByAllocationStatus(AllocationStatus.BENCH);

        List<BenchDtos.BenchEmployeeDto> filtered = benchList.stream()
                .filter(e -> departmentId == null || e.getDepartment().getId().equals(departmentId))
                .filter(e -> minExperience == null || e.getYearsOfExperience().compareTo(minExperience) >= 0)
                .filter(e -> skillId == null || employeeSkillRepository.existsByEmployeeIdAndSkillId(e.getId(), skillId))
                .map(this::toBenchDto)
                .toList();

        List<BenchDtos.BenchEmployeeDto> mutable = new ArrayList<>(filtered);
        if ("durationAsc".equalsIgnoreCase(sortBy)) {
            mutable.sort(Comparator.comparingLong(BenchDtos.BenchEmployeeDto::benchDurationDays));
        } else {
            mutable.sort(Comparator.comparingLong(BenchDtos.BenchEmployeeDto::benchDurationDays).reversed());
        }
        return mutable;
    }

    @Transactional(readOnly = true)
    public BenchDtos.BenchAnalyticsDto getBenchAnalytics() {
        List<BenchDtos.BenchEmployeeDto> bench = getBenchEmployees(null, null, null, "durationDesc");
        long total = bench.size();
        double avgDays = bench.stream()
                .mapToLong(BenchDtos.BenchEmployeeDto::benchDurationDays)
                .average()
                .orElse(0.0);

        Map<String, Long> riskDistribution = new LinkedHashMap<>();
        for (BenchRiskLevel level : BenchRiskLevel.values()) {
            riskDistribution.put(level.name(), 0L);
        }
        Map<String, Long> deptBreakdown = new LinkedHashMap<>();

        for (BenchDtos.BenchEmployeeDto dto : bench) {
            riskDistribution.merge(dto.riskLevel().name(), 1L, Long::sum);
            deptBreakdown.merge(dto.departmentName(), 1L, Long::sum);
        }

        return new BenchDtos.BenchAnalyticsDto(total, Math.round(avgDays * 10.0) / 10.0, riskDistribution, deptBreakdown);
    }

    @Transactional(readOnly = true)
    public List<BenchDtos.BenchHistoryDto> getBenchHistory(Long employeeId) {
        return benchHistoryRepository.findByEmployeeIdOrderByRecordedAtDesc(employeeId).stream()
                .map(bh -> new BenchDtos.BenchHistoryDto(
                        bh.getId(),
                        bh.getEmployee().getId(),
                        bh.getStatusFrom(),
                        bh.getStatusTo(),
                        bh.getStartDate(),
                        bh.getEndDate(),
                        bh.getDurationDays(),
                        bh.getNotes(),
                        bh.getRecordedAt()
                ))
                .toList();
    }

    private BenchDtos.BenchEmployeeDto toBenchDto(Employee employee) {
        long days = employeeService.calculateBenchDurationDays(employee);
        BenchRiskLevel risk = systemConfigService.classifyBenchRisk(days);
        return new BenchDtos.BenchEmployeeDto(
                employee.getId(),
                employee.getEmployeeCode(),
                employee.getFullName(),
                employee.getEmail(),
                employee.getDepartment().getName(),
                employee.getDesignation(),
                employee.getYearsOfExperience(),
                employee.getAllocationStatus(),
                employee.getBenchStartDate(),
                days,
                risk,
                employee.getAvailabilityDate(),
                employeeSkillRepository.findByEmployeeId(employee.getId()).stream()
                        .map(employeeService::toEmployeeSkillDto)
                        .toList()
        );
    }
}
