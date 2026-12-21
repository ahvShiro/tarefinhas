package br.com.shiroshima.backend.dtos;

import jakarta.validation.constraints.NotBlank;

/**
 * Body of DELETE /users/me. The person types the account's e-mail and the password to confirm. Same messages as the
 * frontend (validateDeleteAccount). The password is never trimmed.
 */
public record DeleteAccountRequest(
        @NotBlank(message = "Escreva seu e-mail para confirmar.")
        String email,

        @NotBlank(message = "Informe sua senha.")
        String password) {
}
