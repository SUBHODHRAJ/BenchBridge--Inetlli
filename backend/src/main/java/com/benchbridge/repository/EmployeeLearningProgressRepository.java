package com.benchbridge.repository;

import com.benchbridge.entity.EmployeeLearningProgress;
import com.benchbridge.enums.LearningProgressStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface EmployeeLearningProgressRepository extends JpaRepository<EmployeeLearningProgress, Long> {
    Optional<EmployeeLearningProgress> findByLearningPathItemId(Long learningPathItemId);
    List<EmployeeLearningProgress> findByEmployeeId(Long employeeId);
    long countByProgressStatus(LearningProgressStatus status);
}
