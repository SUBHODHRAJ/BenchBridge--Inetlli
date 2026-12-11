package com.benchbridge.repository;

import com.benchbridge.entity.Project;
import com.benchbridge.enums.ProjectStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;

public interface ProjectRepository extends JpaRepository<Project, Long> {
    Optional<Project> findByProjectCode(String projectCode);
    long countByStatus(ProjectStatus status);

    @Query("""
        SELECT p FROM Project p
        WHERE (:status IS NULL OR p.status = :status)
          AND (:domain IS NULL OR LOWER(p.technologyDomain) LIKE LOWER(CONCAT('%', :domain, '%')))
          AND (:priority IS NULL OR p.priority = :priority)
          AND (:creatorEmail IS NULL OR LOWER(p.createdBy.email) = LOWER(:creatorEmail))
          AND (:search IS NULL OR LOWER(p.name) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(p.clientName) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(p.projectCode) LIKE LOWER(CONCAT('%', :search, '%')))
        """)
    Page<Project> searchProjects(
            @Param("status") ProjectStatus status,
            @Param("domain") String domain,
            @Param("priority") String priority,
            @Param("creatorEmail") String creatorEmail,
            @Param("search") String search,
            Pageable pageable);
}
