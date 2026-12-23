package br.com.shiroshima.backend.services;

import java.io.IOException;
import java.time.Instant;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

import br.com.shiroshima.backend.dtos.StepAttachmentResponse;
import br.com.shiroshima.backend.exceptions.BusinessException;
import br.com.shiroshima.backend.exceptions.NotFoundException;
import br.com.shiroshima.backend.models.AttachmentKind;
import br.com.shiroshima.backend.models.MiniTask;
import br.com.shiroshima.backend.models.PhotoSize;
import br.com.shiroshima.backend.models.StepAttachment;
import br.com.shiroshima.backend.models.User;
import br.com.shiroshima.backend.repositories.AttachmentStorage;
import br.com.shiroshima.backend.repositories.MiniTaskRepository;
import br.com.shiroshima.backend.repositories.StepAttachmentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * Step photos: processed here (StepPhotoProcessor), kept in the photo storage (R2) as the photo and its thumbnail
 * (StorageObjects) and served by the API, which checks the owner. Deleting a photo is the same soft delete as any
 * attachment (StepAttachmentService); its bytes leave the storage later (AttachmentCleanupService).
 *
 * <p>No transaction around the upload: processing and the storage take time, and a database connection is held only
 * for the short save at the end.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class StepPhotoService {

    /** Same as the check in the frontend. Smaller than {@code spring.servlet.multipart.max-file-size} (step files). */
    public static final long MAX_FILE_BYTES = 20L * 1024 * 1024;
    public static final String TOO_BIG_MESSAGE = "A foto é grande demais. Use uma de até 20 MB.";
    private static final String JPEG = "image/jpeg";

    private final UserService userService;
    private final MiniTaskRepository miniTaskRepository;
    private final StepAttachmentRepository stepAttachmentRepository;
    private final StepPhotoProcessor processor;
    private final AttachmentStorage storage;
    private final TransactionTemplate transactionTemplate;

    /** A new photo on one of the user's steps. The storage first, then the row; a failed row removes the bytes. */
    public StepAttachmentResponse upload(UUID miniTaskId, MultipartFile file) {
        if (file == null || file.isEmpty()) throw new BusinessException(StepPhotoProcessor.FIELD, "Escolha uma imagem.");
        if (file.getSize() > MAX_FILE_BYTES) throw new BusinessException(StepPhotoProcessor.FIELD, TOO_BIG_MESSAGE);

        User user = userService.fetchAuthenticatedUser();
        MiniTask miniTask = miniTaskRepository.findByIdAndUser(miniTaskId, user)
                .orElseThrow(() -> new NotFoundException("Passo não encontrado."));

        StepPhotoProcessor.ProcessedPhoto photo = processor.process(readBytes(file));
        String key = StorageObjects.newPhotoKey(user.getId());
        try {
            storage.save(StorageObjects.photo(key, PhotoSize.FULL), photo.full(), JPEG);
            storage.save(StorageObjects.photo(key, PhotoSize.THUMB), photo.thumbnail(), JPEG);
        } catch (RuntimeException exception) {
            removeQuietly(key);
            throw exception;
        }

        try {
            return transactionTemplate.execute(status -> {
                StepAttachment attachment = new StepAttachment();
                attachment.setUser(user);
                attachment.setMiniTask(miniTask);
                attachment.setKind(AttachmentKind.PHOTO);
                attachment.setStorageKey(key);
                attachment.setWidth(photo.width());
                attachment.setHeight(photo.height());
                attachment.setSizeBytes((long) photo.full().length + photo.thumbnail().length);
                attachment.setCreatedAt(Instant.now());
                return StepAttachmentResponse.from(stepAttachmentRepository.save(attachment), null);
            });
        } catch (RuntimeException exception) {
            removeQuietly(key);
            throw exception;
        }
    }

    /** The photo or its thumbnail (JPEG), also of a deleted done step. 404 when it is not one of the user's photos. */
    public byte[] load(UUID attachmentId, String size) {
        PhotoSize photoSize = PhotoSize.fromParam(size);
        StepAttachment attachment = stepAttachmentRepository
                .findByIdAndUser(attachmentId, userService.fetchAuthenticatedUser())
                .filter(found -> found.getKind() == AttachmentKind.PHOTO && found.getStorageKey() != null)
                .orElseThrow(() -> new NotFoundException("Foto não encontrada."));
        return storage.load(StorageObjects.photo(attachment.getStorageKey(), photoSize))
                .orElseThrow(() -> new NotFoundException("Foto não encontrada."));
    }

    private void removeQuietly(String key) {
        try {
            for (String object : StorageObjects.allOf(AttachmentKind.PHOTO, key)) storage.delete(object);
        } catch (RuntimeException exception) {
            // The account purge removes the user's whole folder later.
            log.warn("Step photo {} left in the storage after a failed save", key, exception);
        }
    }

    private static byte[] readBytes(MultipartFile file) {
        try {
            return file.getBytes();
        } catch (IOException exception) {
            throw new BusinessException(StepPhotoProcessor.FIELD, "Não foi possível ler essa imagem. Tente outra.");
        }
    }
}
