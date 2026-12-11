package com.benchbridge.repository;

import com.benchbridge.entity.LearningPath;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LearningPathRepository extends JpaRepository<LearningPath, Long> {
    List<LearningPath> findByEmployeeIdOrderByCreatedAtDesc(Long employeeId);
}
