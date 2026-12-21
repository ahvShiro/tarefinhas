package br.com.shiroshima.backend.dtos;

import br.com.shiroshima.backend.models.User;

/** The person's preferences. dailyGoal and coverColor are null when not chosen (no goal, the app's own color). */
public record PreferencesResponse(
        int focusDays,
        int dayStartHour,
        Integer dailyGoal,
        boolean photoPromptOff,
        String coverColor) {

    public static PreferencesResponse from(User user) {
        return new PreferencesResponse(user.getFocusDays(), user.getDayStartHour(), user.getDailyGoal(),
                user.isPhotoPromptOff(), user.getCoverColor());
    }
}
