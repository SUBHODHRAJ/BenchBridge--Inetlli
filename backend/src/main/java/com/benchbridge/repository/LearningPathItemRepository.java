package com.benchbridge.repository;

import com.benchbridge.entity.LearningPathItem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LearningPathItemRepository extends JpaRepository<LearningPathItem, Long> {
    List<LearningPathItem> findByLearningPathIdOrderBySequenceOrderAsc(Long learningPathId);
}
