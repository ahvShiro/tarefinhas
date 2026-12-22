package br.com.shiroshima.backend.services;

import java.io.IOException;
import java.time.Instant;

import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import br.com.shiroshima.backend.dtos.UserResponse;
import br.com.shiroshima.backend.exceptions.BusinessException;
import br.com.shiroshima.backend.exceptions.NotFoundException;
import br.com.shiroshima.backend.models.User;
import br.com.shiroshima.backend.repositories.ProfilePhotoStorage;
import br.com.shiroshima.backend.repositories.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * Profile photo of the signed-in user. The photo is processed here (ProfilePhotoProcessor), kept in the photo storage
 * (R2), and {@code User.photoUpdatedAt} says whether there is one and versions its address, so browsers can cache it.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ProfilePhotoService {

    /** Same as the check in the frontend. Smaller than {@code spring.servlet.multipart.max-file-size} (step photos). */
    public static final long MAX_FILE_BYTES = 10L * 1024 * 1024;
    public static final String TOO_BIG_MESSAGE = "A imagem é grande demais. Use uma de até 10 MB.";

    private final UserService userService;
    private final UserRepository userRepository;
    private final ProfilePhotoProcessor processor;
    private final ProfilePhotoStorage storage;

    /** Processes and saves the photo, replacing the one there was. The storage first: a failure changes nothing. */
    public UserResponse upload(MultipartFile file) {
        if (file == null || file.isEmpty()) throw new BusinessException(ProfilePhotoProcessor.FIELD, "Escolha uma imagem.");
        if (file.getSize() > MAX_FILE_BYTES) throw new BusinessException(ProfilePhotoProcessor.FIELD, TOO_BIG_MESSAGE);

        byte[] photo = processor.toProfilePhoto(readBytes(file));
        User user = userService.fetchAuthenticatedUser();
        storage.save(user.getId(), photo);
        user.setPhotoUpdatedAt(Instant.now());
        return UserResponse.from(userRepository.save(user));
    }

    /** The photo (JPEG). 404 when the user has none. */
    public byte[] load() {
        User user = userService.fetchAuthenticatedUser();
        if (user.getPhotoUpdatedAt() == null) throw new NotFoundException("Sem foto de perfil.");
        return storage.load(user.getId()).orElseThrow(() -> new NotFoundException("Sem foto de perfil."));
    }

    /**
     * Back to the default photo. The user first: once it says "no photo", the screen shows the default even if the
     * file stays behind. A file that could not be removed is only logged; the next upload replaces it.
     */
    public void delete() {
        User user = userService.fetchAuthenticatedUser();
        if (user.getPhotoUpdatedAt() == null) return;
        user.setPhotoUpdatedAt(null);
        userRepository.save(user);
        try {
            storage.delete(user.getId());
        } catch (RuntimeException exception) {
            log.warn("Profile photo of user {} was not removed from the storage", user.getId(), exception);
        }
    }

    private static byte[] readBytes(MultipartFile file) {
        try {
            return file.getBytes();
        } catch (IOException exception) {
            throw new BusinessException(ProfilePhotoProcessor.FIELD, "Não foi possível ler essa imagem. Tente outra.");
        }
    }
}
