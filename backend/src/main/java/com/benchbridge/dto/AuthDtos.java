package com.benchbridge.dto;

import com.benchbridge.enums.RoleName;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public final class AuthDtos {
    private AuthDtos() {}

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password
    ) {}

    public record RegisterRequest(
            @NotBlank @Email String email,
            @NotBlank @Size(min = 6, max = 100) String password,
            @NotBlank @Size(max = 150) String fullName
    ) {}

    public record AuthResponse(
            String token,
            String tokenType,
            UserSummaryDto user
    ) {}

    public record UserSummaryDto(
            Long id,
            String email,
            String fullName,
            RoleName role,
            boolean active,
            Long employeeId
    ) {}

    public record CreateUserRequest(
            @NotBlank @Email String email,
            @NotBlank @Size(min = 6, max = 100) String password,
            @NotBlank @Size(max = 150) String fullName,
            @NotNull RoleName role
    ) {}

    public record UpdateUserStatusRequest(
            @NotNull Boolean active,
            RoleName role
    ) {}
}
