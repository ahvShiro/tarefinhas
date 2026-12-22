package br.com.shiroshima.backend.repositories;

import java.util.Optional;
import java.util.UUID;

/**
 * Where the bytes of step attachments (photos and files) are kept, each under an object name that starts with the
 * owner's id ({@code <user id>/...}), so all of one person's attachments can be removed together. Which objects an
 * attachment has is decided by the services ({@code services/StorageObjects}). The services only know this
 * interface, so moving the attachments to another storage changes only the implementation.
 */
public interface AttachmentStorage {

    /** Saves the bytes under the object name, replacing what was there. */
    void save(String object, byte[] bytes, String contentType);

    /** The bytes of the object, or empty when it is not there. */
    Optional<byte[]> load(String object);

    /** Removes the object. Nothing happens when it is not there. */
    void delete(String object);

    /** Removes every object of the user, also any left without a row (an upload that failed halfway). */
    void deleteAllOfUser(UUID userId);
}
