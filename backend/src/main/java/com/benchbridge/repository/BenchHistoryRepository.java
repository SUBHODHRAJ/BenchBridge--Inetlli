package com.benchbridge.repository;

import com.benchbridge.entity.BenchHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface BenchHistoryRepository extends JpaRepository<BenchHistory, Long> {
    List<BenchHistory> findByEmployeeIdOrderByRecordedAtDesc(Long employeeId);
}
