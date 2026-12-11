package com.benchbridge.service;

import com.benchbridge.dto.AuthDtos;
import com.benchbridge.entity.Employee;
import com.benchbridge.entity.Role;
import com.benchbridge.entity.User;
import com.benchbridge.enums.RoleName;
import com.benchbridge.exception.BadRequestException;
import com.benchbridge.exception.ResourceNotFoundException;
import com.benchbridge.repository.EmployeeRepository;
import com.benchbridge.repository.RoleRepository;
import com.benchbridge.repository.UserRepository;
import com.benchbridge.security.JwtTokenProvider;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class AuthService {

    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider jwtTokenProvider;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final EmployeeRepository employeeRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditLogService auditLogService;

    public AuthService(
            AuthenticationManager authenticationManager,
            JwtTokenProvider jwtTokenProvider,
            UserRepository userRepository,
            RoleRepository roleRepository,
            EmployeeRepository employeeRepository,
            PasswordEncoder passwordEncoder,
            AuditLogService auditLogService) {
        this.authenticationManager = authenticationManager;
        this.jwtTokenProvider = jwtTokenProvider;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.employeeRepository = employeeRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditLogService = auditLogService;
    }

    public AuthDtos.AuthResponse login(AuthDtos.LoginRequest request) {
        Authentication auth = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.email(), request.password()));
        User user = userRepository.findByEmailIgnoreCase(auth.getName())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        String token = jwtTokenProvider.generateToken(user.getEmail(), user.getRole().getName().name());
        return new AuthDtos.AuthResponse(token, "Bearer", toUserSummary(user));
    }

    @Transactional
    public AuthDtos.AuthResponse register(AuthDtos.RegisterRequest request) {
        if (userRepository.existsByEmailIgnoreCase(request.email())) {
            throw new BadRequestException("An account with this email already exists");
        }
        Role employeeRole = roleRepository.findByName(RoleName.EMPLOYEE)
                .orElseThrow(() -> new ResourceNotFoundException("Default role EMPLOYEE not configured"));

        User user = new User(
                request.email().trim().toLowerCase(),
                passwordEncoder.encode(request.password()),
                request.fullName().trim(),
                employeeRole
        );
        User saved = userRepository.save(user);
        auditLogService.log("USER_REGISTERED", "User", saved.getId().toString(), "Registered " + saved.getEmail());
        String token = jwtTokenProvider.generateToken(saved.getEmail(), saved.getRole().getName().name());
        return new AuthDtos.AuthResponse(token, "Bearer", toUserSummary(saved));
    }

    @Transactional(readOnly = true)
    public AuthDtos.UserSummaryDto getCurrentUser(String email) {
        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return toUserSummary(user);
    }

    @Transactional(readOnly = true)
    public List<AuthDtos.UserSummaryDto> getAllUsers() {
        return userRepository.findAll().stream().map(this::toUserSummary).toList();
    }

    @Transactional
    public AuthDtos.UserSummaryDto createUser(AuthDtos.CreateUserRequest request) {
        if (userRepository.existsByEmailIgnoreCase(request.email())) {
            throw new BadRequestException("Email already in use");
        }
        Role role = roleRepository.findByName(request.role())
                .orElseThrow(() -> new ResourceNotFoundException("Role not found: " + request.role()));
        User user = new User(
                request.email().trim().toLowerCase(),
                passwordEncoder.encode(request.password()),
                request.fullName().trim(),
                role
        );
        User saved = userRepository.save(user);
        auditLogService.log("USER_CREATED", "User", saved.getId().toString(),
                "Created user " + saved.getEmail() + " with role " + role.getName());
        return toUserSummary(saved);
    }

    @Transactional
    public AuthDtos.UserSummaryDto updateUserStatus(Long userId, AuthDtos.UpdateUserStatusRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        user.setActive(request.active());
        if (request.role() != null) {
            Role role = roleRepository.findByName(request.role())
                    .orElseThrow(() -> new ResourceNotFoundException("Role not found: " + request.role()));
            user.setRole(role);
        }
        User saved = userRepository.save(user);
        auditLogService.log("USER_UPDATED", "User", saved.getId().toString(),
                "Updated active=" + saved.isActive() + ", role=" + saved.getRole().getName());
        return toUserSummary(saved);
    }

    public AuthDtos.UserSummaryDto toUserSummary(User user) {
        Long employeeId = employeeRepository.findByUserId(user.getId())
                .map(Employee::getId)
                .orElse(null);
        return new AuthDtos.UserSummaryDto(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getRole().getName(),
                user.isActive(),
                employeeId
        );
    }
}
