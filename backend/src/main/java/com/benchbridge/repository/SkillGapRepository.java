package com.benchbridge.repository;

import com.benchbridge.entity.SkillGap;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;

public interface SkillGapRepository extends JpaRepository<SkillGap, Long> {
    List<SkillGap> findByEmployeeIdAndProjectIdOrderByPriorityRankAsc(Long employeeId, Long projectId);
    void deleteByEmployeeIdAndProjectId(Long employeeId, Long projectId);

    @Query("""
        SELECT g.skill.name, COUNT(g)
        FROM SkillGap g
        WHERE g.gapSeverity <> com.benchbridge.enums.GapSeverity.NONE
        GROUP BY g.skill.name
        ORDER BY COUNT(g) DESC
        """)
    List<Object[]> findMostCommonSkillGaps();
}
