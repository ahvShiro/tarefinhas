package br.com.shiroshima.backend.dtos;

import br.com.shiroshima.backend.models.User;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.Getter;
import lombok.Setter;

/**
 * Body of PATCH /users/me/preferences. A missing field keeps the current value. Only dailyGoal and coverColor give
 * null a meaning (no goal, the app's own color), so they record whether they came in the body; a null in the others
 * is ignored. Same messages as the frontend (models/preferences.ts).
 *
 * <p>A class, not a record: with a record, Jackson 3 reads a missing field and a null one the same way.
 */
@Getter
public class UpdatePreferencesRequest {

    @Setter
    @Min(value = User.MIN_FOCUS_DAYS, message = "Escolha de 1 a 7 dias.")
    @Max(value = User.MAX_FOCUS_DAYS, message = "Escolha de 1 a 7 dias.")
    private Integer focusDays;

    @Setter
    @Min(value = User.MIN_DAY_START_HOUR, message = "Escolha uma hora de 00:00 a 12:00.")
    @Max(value = User.MAX_DAY_START_HOUR, message = "Escolha uma hora de 00:00 a 12:00.")
    private Integer dayStartHour;

    /** Null (when sent) removes the goal. */
    @Min(value = User.MIN_DAILY_GOAL, message = "A meta do dia vai de 1 a 20 tarefas.")
    @Max(value = User.MAX_DAILY_GOAL, message = "A meta do dia vai de 1 a 20 tarefas.")
    private Integer dailyGoal;

    @Setter
    private Boolean photoPromptOff;

    /** Null (when sent) goes back to the app's own color. Checked against the palette by the service. */
    private String coverColor;

    @Getter(lombok.AccessLevel.NONE)
    private boolean dailyGoalSent;

    @Getter(lombok.AccessLevel.NONE)
    private boolean coverColorSent;

    public void setDailyGoal(Integer dailyGoal) {
        this.dailyGoal = dailyGoal;
        this.dailyGoalSent = true;
    }

    public void setCoverColor(String coverColor) {
        this.coverColor = coverColor;
        this.coverColorSent = true;
    }

    /** True when the body had dailyGoal, even as null. */
    public boolean hasDailyGoal() {
        return dailyGoalSent;
    }

    /** True when the body had coverColor, even as null. */
    public boolean hasCoverColor() {
        return coverColorSent;
    }
}
