package com.benchbridge.entity;

import com.benchbridge.enums.LearningProgressStatus;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "employee_learning_progress")
public class EmployeeLearningProgress {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "learning_path_item_id", nullable = false, unique = true)
    private LearningPathItem learningPathItem;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_id", nullable = false)
    private Employee employee;

    @Enumerated(EnumType.STRING)
    @Column(name = "progress_status", nullable = false, length = 30)
    private LearningProgressStatus progressStatus = LearningProgressStatus.NOT_STARTED;

    @Column(name = "progress_percent", nullable = false)
    private Integer progressPercent = 0;

    @Column(name = "started_at")
    private LocalDateTime startedAt;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    @Column(name = "reassessment_requested", nullable = false)
    private boolean reassessmentRequested = false;

    @Column(name = "manager_verified", nullable = false)
    private boolean managerVerified = false;

    @Column(length = 500)
    private String notes;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    public EmployeeLearningProgress() {}

    @PrePersist
    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public LearningPathItem getLearningPathItem() { return learningPathItem; }
    public void setLearningPathItem(LearningPathItem learningPathItem) { this.learningPathItem = learningPathItem; }
    public Employee getEmployee() { return employee; }
    public void setEmployee(Employee employee) { this.employee = employee; }
    public LearningProgressStatus getProgressStatus() { return progressStatus; }
    public void setProgressStatus(LearningProgressStatus progressStatus) { this.progressStatus = progressStatus; }
    public Integer getProgressPercent() { return progressPercent; }
    public void setProgressPercent(Integer progressPercent) { this.progressPercent = progressPercent; }
    public LocalDateTime getStartedAt() { return startedAt; }
    public void setStartedAt(LocalDateTime startedAt) { this.startedAt = startedAt; }
    public LocalDateTime getCompletedAt() { return completedAt; }
    public void setCompletedAt(LocalDateTime completedAt) { this.completedAt = completedAt; }
    public boolean isReassessmentRequested() { return reassessmentRequested; }
    public void setReassessmentRequested(boolean reassessmentRequested) { this.reassessmentRequested = reassessmentRequested; }
    public boolean isManagerVerified() { return managerVerified; }
    public void setManagerVerified(boolean managerVerified) { this.managerVerified = managerVerified; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
}
