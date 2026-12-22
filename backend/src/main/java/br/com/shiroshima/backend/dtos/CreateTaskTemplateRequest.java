package br.com.shiroshima.backend.dtos;

import java.util.List;

import br.com.shiroshima.backend.models.Effort;
import br.com.shiroshima.backend.models.MainTask;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;

/**
 * Body of POST /task-templates: what the "Nova tarefa" form or an existing task has. Same rules as a task, except the
 * description, which may be empty. Texts are saved trimmed.
 */
public record CreateTaskTemplateRequest(
        @NotBlank(message = "Informe o nome.")
        String name,

        /** Optional: empty when missing. */
        String description,

        @Min(value = MainTask.MIN_DEADLINE_DAYS, message = "O prazo deve ser vazio ou um número inteiro de 1 a 7.")
        @Max(value = MainTask.MAX_DEADLINE_DAYS, message = "O prazo deve ser vazio ou um número inteiro de 1 a 7.")
        Integer deadlineDays,

        /** Optional: medium when missing. */
        Effort effort,

        @NotEmpty(message = "Adicione pelo menos 1 passo.")
        List<@NotBlank(message = "Informe o texto do passo.") String> steps) {
}
