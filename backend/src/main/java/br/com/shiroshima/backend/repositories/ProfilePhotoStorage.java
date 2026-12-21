package br.com.shiroshima.backend.repositories;

import java.util.Optional;
import java.util.UUID;

/**
 * Where the profile photos are kept: one JPEG per user, replaced on each change. The service only knows this
 * interface, so moving the photos to another storage changes only the implementation.
 */
public interface ProfilePhotoStorage {

    /** Saves the photo of the user, replacing the one there was. */
    void save(UUID userId, byte[] jpeg);

    /** The photo of the user, or empty when there is none. */
    Optional<byte[]> load(UUID userId);

    /** Removes the photo of the user. Nothing happens when there is none. */
    void delete(UUID userId);
}
