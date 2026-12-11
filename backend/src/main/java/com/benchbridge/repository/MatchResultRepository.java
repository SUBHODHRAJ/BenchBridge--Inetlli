package com.benchbridge.repository;

import com.benchbridge.entity.MatchResult;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface MatchResultRepository extends JpaRepository<MatchResult, Long> {
    List<MatchResult> findByProjectIdOrderByCompatibilityScoreDesc(Long projectId);
    List<MatchResult> findByEmployeeIdOrderByCompatibilityScoreDesc(Long employeeId);
    Optional<MatchResult> findTopByProjectIdAndEmployeeIdOrderByCalculatedAtDesc(Long projectId, Long employeeId);
    void deleteByProjectIdAndEmployeeId(Long projectId, Long employeeId);
}
