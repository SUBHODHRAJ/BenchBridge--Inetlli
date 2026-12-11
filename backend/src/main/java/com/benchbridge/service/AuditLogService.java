package com.benchbridge.service;

import com.benchbridge.dto.AnalyticsDtos;
import com.benchbridge.entity.AuditLog;
import com.benchbridge.repository.AuditLogRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;

    public AuditLogService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional
    public void log(String action, String entityType, String entityId, String details) {
        String actorEmail = "system@benchbridge.local";
        String actorRole = "SYSTEM";
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated() && !"anonymousUser".equals(auth.getPrincipal())) {
            actorEmail = auth.getName();
            actorRole = auth.getAuthorities().stream()
                    .findFirst()
                    .map(a -> a.getAuthority().replace("ROLE_", ""))
                    .orElse("USER");
        }
        auditLogRepository.save(new AuditLog(actorEmail, actorRole, action, entityType, entityId, details));
    }

    @Transactional(readOnly = true)
    public Page<AnalyticsDtos.AuditLogDto> getAuditLogs(String entityType, Pageable pageable) {
        Page<AuditLog> page = (entityType != null && !entityType.isBlank())
                ? auditLogRepository.findByEntityTypeOrderByCreatedAtDesc(entityType, pageable)
                : auditLogRepository.findAllByOrderByCreatedAtDesc(pageable);
        return page.map(a -> new AnalyticsDtos.AuditLogDto(
                a.getId(), a.getActorEmail(), a.getActorRole(), a.getAction(),
                a.getEntityType(), a.getEntityId(), a.getDetails(), a.getCreatedAt()
        ));
    }
}
