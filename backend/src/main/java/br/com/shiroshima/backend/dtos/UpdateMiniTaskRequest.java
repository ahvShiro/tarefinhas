package br.com.shiroshima.backend.dtos;

import java.time.LocalDate;

import jakarta.validation.constraints.Pattern;
import lombok.Getter;
import lombok.Setter;

/**
 * Body of PATCH /mini-tasks/{id}. A missing field keeps the current value. Null has a meaning only in the schedule:
 * a null scheduledDate puts the step back in the task bank (and drops its time), a null scheduledTime leaves it in
 * "Sem hora" of its day. So those two record whether they came in the body.
 *
 * <p>A class, not a record: with a record, Jackson 3 reads a missing field and a null one the same way. The setter
 * runs only when the field is in the body.
 */
@Getter
public class UpdateMiniTaskRequest {

    public static final String TIME_PATTERN = "^([01]\\d|2[0-3]):[0-5]\\d$";
    public static final String TIME_MESSAGE = "Use uma hora no formato HH:mm.";
    /** At least one character that is not a space. @Pattern skips null, so a missing field still passes. */
    public static final String NOT_BLANK = "(?s).*\\S.*";

    @Setter
    @Pattern(regexp = NOT_BLANK,
            message = "Um passo não pode ficar vazio. Para tirar um passo, use “Deletar” no menu dele.")
    private String text;

    @Setter
    private Boolean done;

    @Setter
    private Boolean inProgress;

    private LocalDate scheduledDate;

    @Pattern(regexp = TIME_PATTERN, message = TIME_MESSAGE)
    private String scheduledTime;

    @Getter(lombok.AccessLevel.NONE)
    private boolean scheduledDateSent;

    @Getter(lombok.AccessLevel.NONE)
    private boolean scheduledTimeSent;

    public void setScheduledDate(LocalDate scheduledDate) {
        this.scheduledDate = scheduledDate;
        this.scheduledDateSent = true;
    }

    public void setScheduledTime(String scheduledTime) {
        this.scheduledTime = scheduledTime;
        this.scheduledTimeSent = true;
    }

    /** True when the body had scheduledDate, even as null. */
    public boolean hasScheduledDate() {
        return scheduledDateSent;
    }

    /** True when the body had scheduledTime, even as null. */
    public boolean hasScheduledTime() {
        return scheduledTimeSent;
    }
}
