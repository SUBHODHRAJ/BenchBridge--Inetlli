package com.benchbridge.repository;

import com.benchbridge.entity.Allocation;
import com.benchbridge.enums.ProjectAllocationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AllocationRepository extends JpaRepository<Allocation, Long> {
    List<Allocation> findByProjectId(Long projectId);
    List<Allocation> findByEmployeeId(Long employeeId);
    List<Allocation> findByStatus(ProjectAllocationStatus status);
    boolean existsByProjectIdAndEmployeeIdAndStatusIn(Long projectId, Long employeeId, List<ProjectAllocationStatus> statuses);
    long countByProjectIdAndStatusIn(Long projectId, List<ProjectAllocationStatus> statuses);
    boolean existsByEmployeeIdAndStatusIn(Long employeeId, List<ProjectAllocationStatus> statuses);
}
