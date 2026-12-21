package br.com.shiroshima.backend.dtos;

import java.time.Instant;
import java.util.UUID;

import br.com.shiroshima.backend.models.User;

/** The signed-in person. {@code photoUpdatedAt} is null when there is no profile photo. */
public record UserResponse(UUID id, String name, String email, Instant photoUpdatedAt) {

    public static UserResponse from(User user) {
        return new UserResponse(user.getId(), user.getName(), user.getEmail(), user.getPhotoUpdatedAt());
    }
}
