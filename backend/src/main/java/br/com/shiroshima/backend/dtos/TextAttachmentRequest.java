package br.com.shiroshima.backend.dtos;

import br.com.shiroshima.backend.models.StepAttachment;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Body of POST /mini-tasks/{id}/attachments/texts and PATCH /attachments/{id}. The text is kept as written: spaces at
 * the ends are not removed, but a text of only spaces is refused.
 */
public record TextAttachmentRequest(
        @NotBlank(message = "Escreva um texto.")
        @Size(max = StepAttachment.MAX_TEXT_LENGTH, message = "O texto passa de 5.000 caracteres.")
        String text) {
}
