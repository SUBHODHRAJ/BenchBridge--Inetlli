package com.benchbridge.entity;

import com.benchbridge.enums.AllocationStatus;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "employees")
public class Employee {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", unique = true)
    private User user;

    @Column(name = "employee_code", nullable = false, unique = true, length = 30)
    private String employeeCode;

    @Column(name = "full_name", nullable = false, length = 150)
    private String fullName;

    @Column(nullable = false, unique = true, length = 150)
    private String email;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "department_id", nullable = false)
    private Department department;

    @Column(nullable = false, length = 120)
    private String designation;

    @Column(name = "years_of_experience", nullable = false, precision = 4, scale = 1)
    private BigDecimal yearsOfExperience = BigDecimal.ZERO;

    @Column(name = "employment_status", nullable = false, length = 40)
    private String employmentStatus = "ACTIVE";

    @Enumerated(EnumType.STRING)
    @Column(name = "allocation_status", nullable = false, length = 40)
    private AllocationStatus allocationStatus = AllocationStatus.BENCH;

    @Column(name = "bench_start_date")
    private LocalDate benchStartDate;

    @Column(name = "availability_date")
    private LocalDate availabilityDate;

    @Column(name = "preferred_domains", length = 255)
    private String preferredDomains;

    @Column(name = "preferred_project_type", length = 120)
    private String preferredProjectType;

    @Column(length = 120)
    private String location;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    public Employee() {}

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getEmployeeCode() { return employeeCode; }
    public void setEmployeeCode(String employeeCode) { this.employeeCode = employeeCode; }
    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public Department getDepartment() { return department; }
    public void setDepartment(Department department) { this.department = department; }
    public String getDesignation() { return designation; }
    public void setDesignation(String designation) { this.designation = designation; }
    public BigDecimal getYearsOfExperience() { return yearsOfExperience; }
    public void setYearsOfExperience(BigDecimal yearsOfExperience) { this.yearsOfExperience = yearsOfExperience; }
    public String getEmploymentStatus() { return employmentStatus; }
    public void setEmploymentStatus(String employmentStatus) { this.employmentStatus = employmentStatus; }
    public AllocationStatus getAllocationStatus() { return allocationStatus; }
    public void setAllocationStatus(AllocationStatus allocationStatus) { this.allocationStatus = allocationStatus; }
    public LocalDate getBenchStartDate() { return benchStartDate; }
    public void setBenchStartDate(LocalDate benchStartDate) { this.benchStartDate = benchStartDate; }
    public LocalDate getAvailabilityDate() { return availabilityDate; }
    public void setAvailabilityDate(LocalDate availabilityDate) { this.availabilityDate = availabilityDate; }
    public String getPreferredDomains() { return preferredDomains; }
    public void setPreferredDomains(String preferredDomains) { this.preferredDomains = preferredDomains; }
    public String getPreferredProjectType() { return preferredProjectType; }
    public void setPreferredProjectType(String preferredProjectType) { this.preferredProjectType = preferredProjectType; }
    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
}
