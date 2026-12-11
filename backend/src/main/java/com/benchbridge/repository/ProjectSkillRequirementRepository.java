package com.benchbridge.repository;

import com.benchbridge.entity.ProjectSkillRequirement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;

public interface ProjectSkillRequirementRepository extends JpaRepository<ProjectSkillRequirement, Long> {
    List<ProjectSkillRequirement> findByProjectId(Long projectId);
    void deleteByProjectId(Long projectId);

    @Query("""
        SELECT r.skill.name, COUNT(r), SUM(CASE WHEN r.mandatory = true THEN 1 ELSE 0 END)
        FROM ProjectSkillRequirement r
        GROUP BY r.skill.name
        ORDER BY COUNT(r) DESC
        """)
    List<Object[]> findTopDemandedSkills();
}
