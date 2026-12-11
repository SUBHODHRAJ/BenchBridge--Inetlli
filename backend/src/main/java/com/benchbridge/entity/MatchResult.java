package com.benchbridge.entity;

import com.benchbridge.enums.EligibilityStatus;
import com.benchbridge.enums.MatchClassification;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "match_results")
public class MatchResult {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "project_id", nullable = false)
    private Project project;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "employee_id", nullable = false)
    private Employee employee;

    @Column(name = "compatibility_score", nullable = false, precision = 5, scale = 2)
    private BigDecimal compatibilityScore;

    @Enumerated(EnumType.STRING)
    @Column(name = "eligibility_status", nullable = false, length = 40)
    private EligibilityStatus eligibilityStatus;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private MatchClassification classification;

    @Column(name = "experience_match", nullable = false)
    private boolean experienceMatch;

    @Column(name = "availability_match", nullable = false)
    private boolean availabilityMatch;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String explanation;

    @Column(name = "matching_skills_json", columnDefinition = "TEXT")
    private String matchingSkillsJson;

    @Column(name = "missing_skills_json", columnDefinition = "TEXT")
    private String missingSkillsJson;

    @Column(name = "underdeveloped_skills_json", columnDefinition = "TEXT")
    private String underdevelopedSkillsJson;

    @Column(name = "mandatory_failures_json", columnDefinition = "TEXT")
    private String mandatoryFailuresJson;

    @Column(name = "calculated_at", nullable = false)
    private LocalDateTime calculatedAt;

    public MatchResult() {}

    @PrePersist
    protected void onCreate() {
        if (this.calculatedAt == null) {
            this.calculatedAt = LocalDateTime.now();
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Project getProject() { return project; }
    public void setProject(Project project) { this.project = project; }
    public Employee getEmployee() { return employee; }
    public void setEmployee(Employee employee) { this.employee = employee; }
    public BigDecimal getCompatibilityScore() { return compatibilityScore; }
    public void setCompatibilityScore(BigDecimal compatibilityScore) { this.compatibilityScore = compatibilityScore; }
    public EligibilityStatus getEligibilityStatus() { return eligibilityStatus; }
    public void setEligibilityStatus(EligibilityStatus eligibilityStatus) { this.eligibilityStatus = eligibilityStatus; }
    public MatchClassification getClassification() { return classification; }
    public void setClassification(MatchClassification classification) { this.classification = classification; }
    public boolean isExperienceMatch() { return experienceMatch; }
    public void setExperienceMatch(boolean experienceMatch) { this.experienceMatch = experienceMatch; }
    public boolean isAvailabilityMatch() { return availabilityMatch; }
    public void setAvailabilityMatch(boolean availabilityMatch) { this.availabilityMatch = availabilityMatch; }
    public String getExplanation() { return explanation; }
    public void setExplanation(String explanation) { this.explanation = explanation; }
    public String getMatchingSkillsJson() { return matchingSkillsJson; }
    public void setMatchingSkillsJson(String matchingSkillsJson) { this.matchingSkillsJson = matchingSkillsJson; }
    public String getMissingSkillsJson() { return missingSkillsJson; }
    public void setMissingSkillsJson(String missingSkillsJson) { this.missingSkillsJson = missingSkillsJson; }
    public String getUnderdevelopedSkillsJson() { return underdevelopedSkillsJson; }
    public void setUnderdevelopedSkillsJson(String underdevelopedSkillsJson) { this.underdevelopedSkillsJson = underdevelopedSkillsJson; }
    public String getMandatoryFailuresJson() { return mandatoryFailuresJson; }
    public void setMandatoryFailuresJson(String mandatoryFailuresJson) { this.mandatoryFailuresJson = mandatoryFailuresJson; }
    public LocalDateTime getCalculatedAt() { return calculatedAt; }
    public void setCalculatedAt(LocalDateTime calculatedAt) { this.calculatedAt = calculatedAt; }
}
