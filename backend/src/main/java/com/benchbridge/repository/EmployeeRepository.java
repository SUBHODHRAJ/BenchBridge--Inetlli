package com.benchbridge.repository;

import com.benchbridge.entity.Employee;
import com.benchbridge.enums.AllocationStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

public interface EmployeeRepository extends JpaRepository<Employee, Long> {
    Optional<Employee> findByUserId(Long userId);
    Optional<Employee> findByEmailIgnoreCase(String email);
    Optional<Employee> findByEmployeeCode(String employeeCode);
    List<Employee> findByAllocationStatus(AllocationStatus status);
    long countByAllocationStatus(AllocationStatus status);

    @Query("""
        SELECT DISTINCT e FROM Employee e
        LEFT JOIN EmployeeSkill es ON es.employee = e
        WHERE (:status IS NULL OR e.allocationStatus = :status)
          AND (:departmentId IS NULL OR e.department.id = :departmentId)
          AND (:minExp IS NULL OR e.yearsOfExperience >= :minExp)
          AND (:skillId IS NULL OR es.skill.id = :skillId)
          AND (:minProficiency IS NULL OR (es.skill.id = :skillId AND es.proficiencyLevel >= :minProficiency))
          AND (:search IS NULL OR LOWER(e.fullName) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(e.email) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(e.designation) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(e.employeeCode) LIKE LOWER(CONCAT('%', :search, '%')))
        """)
    Page<Employee> searchEmployees(
            @Param("status") AllocationStatus status,
            @Param("departmentId") Long departmentId,
            @Param("minExp") BigDecimal minExp,
            @Param("skillId") Long skillId,
            @Param("minProficiency") Integer minProficiency,
            @Param("search") String search,
            Pageable pageable);
}
