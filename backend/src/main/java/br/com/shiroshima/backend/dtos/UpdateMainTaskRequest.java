package br.com.shiroshima.backend.dtos;

import br.com.shiroshima.backend.models.Effort;
import br.com.shiroshima.backend.models.MainTask;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import lombok.Getter;
import lombok.Setter;

/**
 * Body of PATCH /main-tasks/{id} ("Editar tarefa"). A missing field keeps the current value. Only deadlineDays gives
 * null a meaning (no deadline), so it records whether it came in the body.
 *
 * <p>A class, not a record: with a record, Jackson 3 reads a missing field and a null one the same way, and then
 * "no deadline" and "keep the deadline" look alike. The setter runs only when the field is in the body.
 */
@Getter
public class UpdateMainTaskRequest {

    @Setter
    @Pattern(regexp = UpdateMiniTaskRequest.NOT_BLANK, message = "Informe o nome.")
    private String name;

    @Setter
    @Pattern(regexp = UpdateMiniTaskRequest.NOT_BLANK, message = "Informe a descrição.")
    private String description;

    /** Null (when sent) removes the deadline. It still counts from the task's createdAt. */
    @Min(value = MainTask.MIN_DEADLINE_DAYS, message = "O prazo deve ser vazio ou um número inteiro de 1 a 7.")
    @Max(value = MainTask.MAX_DEADLINE_DAYS, message = "O prazo deve ser vazio ou um número inteiro de 1 a 7.")
    private Integer deadlineDays;

    @Setter
    private Effort effort;

    @Getter(lombok.AccessLevel.NONE)
    private boolean deadlineDaysSent;

    public void setDeadlineDays(Integer deadlineDays) {
        this.deadlineDays = deadlineDays;
        this.deadlineDaysSent = true;
    }

    /** True when the body had deadlineDays, even as null. */
    public boolean hasDeadlineDays() {
        return deadlineDaysSent;
    }
}
