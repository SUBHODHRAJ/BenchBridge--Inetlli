package com.benchbridge.repository;

import com.benchbridge.entity.EmployeeSkill;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface EmployeeSkillRepository extends JpaRepository<EmployeeSkill, Long> {
    List<EmployeeSkill> findByEmployeeId(Long employeeId);
    Optional<EmployeeSkill> findByEmployeeIdAndSkillId(Long employeeId, Long skillId);
    boolean existsByEmployeeIdAndSkillId(Long employeeId, Long skillId);
    List<EmployeeSkill> findByReassessmentRequestedTrue();
}
