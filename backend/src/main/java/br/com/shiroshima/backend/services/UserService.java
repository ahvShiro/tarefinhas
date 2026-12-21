package br.com.shiroshima.backend.services;

import java.util.Locale;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.shiroshima.backend.dtos.PreferencesResponse;
import br.com.shiroshima.backend.dtos.UpdatePreferencesRequest;
import br.com.shiroshima.backend.dtos.UpdateUserRequest;
import br.com.shiroshima.backend.exceptions.BusinessException;
import br.com.shiroshima.backend.models.ColorPalette;
import br.com.shiroshima.backend.dtos.UserResponse;
import br.com.shiroshima.backend.models.User;
import br.com.shiroshima.backend.repositories.UserRepository;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;

    /** The user of the current request. Only called on routes that require a token. */
    public User fetchAuthenticatedUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof User user)) {
            throw new IllegalStateException("No signed-in user on a route that requires one");
        }
        return user;
    }

    public UserResponse getCurrentUser() {
        return UserResponse.from(fetchAuthenticatedUser());
    }

    @Transactional
    public UserResponse updateCurrentUser(UpdateUserRequest request) {
        User user = fetchAuthenticatedUser();
        user.setName(request.name().trim());
        return UserResponse.from(userRepository.save(user));
    }

    /** Changes only the preferences in the body (see UpdatePreferencesRequest). The limits are checked by the DTO. */
    @Transactional
    public PreferencesResponse updatePreferences(UpdatePreferencesRequest request) {
        User user = fetchAuthenticatedUser();
        if (request.getFocusDays() != null) user.setFocusDays(request.getFocusDays());
        if (request.getDayStartHour() != null) user.setDayStartHour(request.getDayStartHour());
        if (request.hasDailyGoal()) user.setDailyGoal(request.getDailyGoal());
        if (request.getPhotoPromptOff() != null) user.setPhotoPromptOff(request.getPhotoPromptOff());
        if (request.hasCoverColor()) {
            String color = request.getCoverColor();
            if (color != null && !ColorPalette.contains(color)) {
                throw new BusinessException("coverColor", "Escolha uma das cores da paleta.");
            }
            user.setCoverColor(color == null ? null : color.toLowerCase(Locale.ROOT));
        }
        // The user comes from the security context, outside this transaction: save merges the change.
        return PreferencesResponse.from(userRepository.save(user));
    }
}
