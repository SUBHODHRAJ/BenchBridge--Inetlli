package com.benchbridge.repository;

import com.benchbridge.entity.LearningResource;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LearningResourceRepository extends JpaRepository<LearningResource, Long> {
    List<LearningResource> findBySkillId(Long skillId);
    List<LearningResource> findBySkillIdOrderByEstimatedHoursAsc(Long skillId);
}
