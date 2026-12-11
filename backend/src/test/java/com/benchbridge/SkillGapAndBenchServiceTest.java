package com.benchbridge;

import com.benchbridge.entity.Employee;
import com.benchbridge.entity.SystemConfiguration;
import com.benchbridge.enums.AllocationStatus;
import com.benchbridge.enums.BenchRiskLevel;
import com.benchbridge.enums.GapSeverity;
import com.benchbridge.repository.SystemConfigurationRepository;
import com.benchbridge.service.EmployeeService;
import com.benchbridge.service.SkillGapService;
import com.benchbridge.service.SystemConfigService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SkillGapAndBenchServiceTest {

    @Mock
    private SystemConfigurationRepository configRepository;

    @Test
    void benchDurationCalculation_usesBenchStartDate() {
        EmployeeService employeeService = new EmployeeService(null, null, null, null, null, null, null, null, null);
        Employee emp = new Employee();
        emp.setAllocationStatus(AllocationStatus.BENCH);
        emp.setBenchStartDate(LocalDate.now().minusDays(25));

        assertEquals(25L, employeeService.calculateBenchDurationDays(emp));

        emp.setAllocationStatus(AllocationStatus.ALLOCATED);
        assertEquals(0L, employeeService.calculateBenchDurationDays(emp));
    }

    @Test
    void benchRiskClassification_respectsConfigurableThresholds() {
        when(configRepository.findByConfigKey(SystemConfigService.BENCH_NORMAL_MAX))
                .thenReturn(Optional.of(new SystemConfiguration(SystemConfigService.BENCH_NORMAL_MAX, "15", "")));
        when(configRepository.findByConfigKey(SystemConfigService.BENCH_ATTENTION_MAX))
                .thenReturn(Optional.of(new SystemConfiguration(SystemConfigService.BENCH_ATTENTION_MAX, "30", "")));
        when(configRepository.findByConfigKey(SystemConfigService.BENCH_HIGH_MAX))
                .thenReturn(Optional.of(new SystemConfiguration(SystemConfigService.BENCH_HIGH_MAX, "60", "")));

        SystemConfigService configService = new SystemConfigService(configRepository);
        assertEquals(BenchRiskLevel.NORMAL, configService.classifyBenchRisk(10));
        assertEquals(BenchRiskLevel.ATTENTION, configService.classifyBenchRisk(22));
        assertEquals(BenchRiskLevel.HIGH_RISK, configService.classifyBenchRisk(45));
        assertEquals(BenchRiskLevel.CRITICAL, configService.classifyBenchRisk(75));
    }

    @Test
    void skillGapSeverity_distinguishesMandatoryMissingAndPartial() {
        SkillGapService gapService = new SkillGapService(null, null, null, null, null);
        assertEquals(GapSeverity.NONE, gapService.calculateSeverity(4, 4, true));
        assertEquals(GapSeverity.CRITICAL, gapService.calculateSeverity(0, 4, true));
        assertEquals(GapSeverity.HIGH, gapService.calculateSeverity(1, 4, false));
        assertEquals(GapSeverity.MEDIUM, gapService.calculateSeverity(2, 4, false));
        assertEquals(GapSeverity.LOW, gapService.calculateSeverity(3, 4, false));
    }
}
