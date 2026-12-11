package com.benchbridge.entity;

import com.benchbridge.enums.GapSeverity;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "skill_gaps")
public class SkillGap {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_id", nullable = false)
    private Employee employee;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "project_id", nullable = false)
    private Project project;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "skill_id", nullable = false)
    private Skill skill;

    @Column(name = "current_proficiency", nullable = false)
    private Integer currentProficiency;

    @Column(name = "required_proficiency", nullable = false)
    private Integer requiredProficiency;

    @Enumerated(EnumType.STRING)
    @Column(name = "gap_severity", nullable = false, length = 30)
    private GapSeverity gapSeverity;

    @Column(nullable = false)
    private boolean mandatory;

    @Column(name = "importance_weight", nullable = false)
    private Integer importanceWeight;

    @Column(name = "priority_rank", nullable = false)
    private Integer priorityRank;

    @Column(name = "analyzed_at", nullable = false)
    private LocalDateTime analyzedAt;

    public SkillGap() {}

    @PrePersist
    protected void onCreate() {
        if (this.analyzedAt == null) {
            this.analyzedAt = LocalDateTime.now();
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Employee getEmployee() { return employee; }
    public void setEmployee(Employee employee) { this.employee = employee; }
    public Project getProject() { return project; }
    public void setProject(Project project) { this.project = project; }
    public Skill getSkill() { return skill; }
    public void setSkill(Skill skill) { this.skill = skill; }
    public Integer getCurrentProficiency() { return currentProficiency; }
    public void setCurrentProficiency(Integer currentProficiency) { this.currentProficiency = currentProficiency; }
    public Integer getRequiredProficiency() { return requiredProficiency; }
    public void setRequiredProficiency(Integer requiredProficiency) { this.requiredProficiency = requiredProficiency; }
    public GapSeverity getGapSeverity() { return gapSeverity; }
    public void setGapSeverity(GapSeverity gapSeverity) { this.gapSeverity = gapSeverity; }
    public boolean isMandatory() { return mandatory; }
    public void setMandatory(boolean mandatory) { this.mandatory = mandatory; }
    public Integer getImportanceWeight() { return importanceWeight; }
    public void setImportanceWeight(Integer importanceWeight) { this.importanceWeight = importanceWeight; }
    public Integer getPriorityRank() { return priorityRank; }
    public void setPriorityRank(Integer priorityRank) { this.priorityRank = priorityRank; }
    public LocalDateTime getAnalyzedAt() { return analyzedAt; }
    public void setAnalyzedAt(LocalDateTime analyzedAt) { this.analyzedAt = analyzedAt; }
}
