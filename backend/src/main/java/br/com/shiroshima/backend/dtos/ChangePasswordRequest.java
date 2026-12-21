package br.com.shiroshima.backend.dtos;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Body of PUT /users/me/password. Same messages as the frontend (validatePasswordChange). The new password follows
 * the sign-up rule (SignUpRequest). Passwords are never trimmed: a space can be part of one.
 */
public record ChangePasswordRequest(
        @NotBlank(message = "Informe sua senha atual.")
        String currentPassword,

        @NotBlank(message = "Informe a nova senha.")
        @Size(min = SignUpRequest.MIN_PASSWORD_LENGTH, message = "Use uma senha com pelo menos 8 caracteres.")
        @Pattern(regexp = SignUpRequest.STRONG_PASSWORD_PATTERN,
                message = "Use pelo menos 1 letra maiúscula, 1 minúscula, 1 número e 1 caractere especial.")
        String newPassword,

        @NotBlank(message = "Digite a nova senha de novo para confirmar.")
        String newPasswordConfirmation) {
}
