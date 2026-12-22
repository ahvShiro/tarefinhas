package br.com.shiroshima.backend.services;

import java.util.List;
import java.util.UUID;

import br.com.shiroshima.backend.models.AttachmentKind;
import br.com.shiroshima.backend.models.PhotoSize;

/**
 * Names of the objects of an attachment in the AttachmentStorage, from its {@code storageKey}. A photo has two (the
 * photo and its thumbnail, JPEG); a file has one, its key. Every key starts with the owner's id, so the account purge
 * removes the whole folder.
 */
final class StorageObjects {

    private StorageObjects() {
    }

    /** Key of a new photo: {@code <user id>/<random id>}. */
    static String newPhotoKey(UUID userId) {
        return userId + "/" + UUID.randomUUID();
    }

    /** Key of a new file: {@code <user id>/files/<random id>}. */
    static String newFileKey(UUID userId) {
        return userId + "/files/" + UUID.randomUUID();
    }

    static String photo(String key, PhotoSize size) {
        return size == PhotoSize.THUMB ? key + "-thumb.jpg" : key + ".jpg";
    }

    /** Every object of the attachment, to remove them. */
    static List<String> allOf(AttachmentKind kind, String key) {
        if (kind == AttachmentKind.PHOTO) return List.of(photo(key, PhotoSize.FULL), photo(key, PhotoSize.THUMB));
        return List.of(key);
    }
}
