package com.benchbridge.service;

import com.benchbridge.dto.AnalyticsDtos;
import com.benchbridge.entity.SystemConfiguration;
import com.benchbridge.enums.BenchRiskLevel;
import com.benchbridge.enums.MatchClassification;
import com.benchbridge.repository.SystemConfigurationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
public class SystemConfigService {

    public static final String BENCH_NORMAL_MAX = "bench.risk.normal.max_days";
    public static final String BENCH_ATTENTION_MAX = "bench.risk.attention.max_days";
    public static final String BENCH_HIGH_MAX = "bench.risk.high.max_days";
    public static final String MATCH_EXCELLENT_MIN = "match.threshold.excellent";
    public static final String MATCH_STRONG_MIN = "match.threshold.strong";
    public static final String MATCH_PARTIAL_MIN = "match.threshold.partial";

    private final SystemConfigurationRepository configRepository;

    public SystemConfigService(SystemConfigurationRepository configRepository) {
        this.configRepository = configRepository;
    }

    @Transactional(readOnly = true)
    public int getInt(String key, int defaultValue) {
        return configRepository.findByConfigKey(key)
                .map(c -> {
                    try {
                        return Integer.parseInt(c.getConfigValue().trim());
                    } catch (NumberFormatException ex) {
                        return defaultValue;
                    }
                })
                .orElse(defaultValue);
    }

    @Transactional(readOnly = true)
    public BenchRiskLevel classifyBenchRisk(long benchDays) {
        int normalMax = getInt(BENCH_NORMAL_MAX, 15);
        int attentionMax = getInt(BENCH_ATTENTION_MAX, 30);
        int highMax = getInt(BENCH_HIGH_MAX, 60);

        if (benchDays <= normalMax) {
            return BenchRiskLevel.NORMAL;
        } else if (benchDays <= attentionMax) {
            return BenchRiskLevel.ATTENTION;
        } else if (benchDays <= highMax) {
            return BenchRiskLevel.HIGH_RISK;
        } else {
            return BenchRiskLevel.CRITICAL;
        }
    }

    @Transactional(readOnly = true)
    public MatchClassification classifyMatchScore(BigDecimal score) {
        int excellentMin = getInt(MATCH_EXCELLENT_MIN, 85);
        int strongMin = getInt(MATCH_STRONG_MIN, 70);
        int partialMin = getInt(MATCH_PARTIAL_MIN, 50);

        double val = score.doubleValue();
        if (val >= excellentMin) {
            return MatchClassification.EXCELLENT_MATCH;
        } else if (val >= strongMin) {
            return MatchClassification.STRONG_MATCH;
        } else if (val >= partialMin) {
            return MatchClassification.PARTIAL_MATCH;
        } else {
            return MatchClassification.LOW_MATCH;
        }
    }

    @Transactional(readOnly = true)
    public List<AnalyticsDtos.SystemConfigDto> getAllConfigs() {
        return configRepository.findAll().stream()
                .map(c -> new AnalyticsDtos.SystemConfigDto(c.getId(), c.getConfigKey(), c.getConfigValue(), c.getDescription()))
                .toList();
    }

    @Transactional
    public AnalyticsDtos.SystemConfigDto updateConfig(String key, String value, String description) {
        SystemConfiguration config = configRepository.findByConfigKey(key)
                .orElseGet(() -> new SystemConfiguration(key, value, description));
        config.setConfigValue(value);
        if (description != null && !description.isBlank()) {
            config.setDescription(description);
        }
        SystemConfiguration saved = configRepository.save(config);
        return new AnalyticsDtos.SystemConfigDto(saved.getId(), saved.getConfigKey(), saved.getConfigValue(), saved.getDescription());
    }
}
