package com.benchbridge.repository;

import com.benchbridge.entity.AllocationHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AllocationHistoryRepository extends JpaRepository<AllocationHistory, Long> {
    List<AllocationHistory> findByAllocationIdOrderByChangedAtDesc(Long allocationId);
    List<AllocationHistory> findByEmployeeIdOrderByChangedAtDesc(Long employeeId);
}
