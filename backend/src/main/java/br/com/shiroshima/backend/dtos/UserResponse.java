package br.com.shiroshima.backend.dtos;

import java.time.Instant;
import java.util.UUID;

import br.com.shiroshima.backend.models.User;

/**
 * The signed-in person. {@code photoUpdatedAt} is null when there is no profile photo. The preferences come along, so
 * the screens have them before they open (the focus area scrolls to the day's start hour when it opens).
 */
public record UserResponse(UUID id, String name, String email, Instant photoUpdatedAt,
        PreferencesResponse preferences) {

    public static UserResponse from(User user) {
        return new UserResponse(user.getId(), user.getName(), user.getEmail(), user.getPhotoUpdatedAt(),
                PreferencesResponse.from(user));
    }
}
