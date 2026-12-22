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
import br.com.shiroshima.backend.models.StepAttachment;
import br.com.shiroshima.backend.models.User;
import br.com.shiroshima.backend.repositories.AttachmentStorage;
import br.com.shiroshima.backend.repositories.MiniTaskRepository;
import br.com.shiroshima.backend.repositories.StepAttachmentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * Documents of a step (PDF, texts, documents, sheets, slides): checked here (StepFileValidator), kept as they
 * came in the attachment storage (R2) and served by the API, which checks the owner. Deleting a file is the same soft
 * delete as any attachment (StepAttachmentService); its bytes leave the storage later (AttachmentCleanupService).
 *
 * <p>No transaction around the upload: the storage takes time, and a database connection is held only for the short
 * save at the end.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class StepFileService {

    /** Same as the check in the frontend. Smaller than {@code spring.servlet.multipart.max-file-size} (step photos). */
    public static final long MAX_FILE_BYTES = 10L * 1024 * 1024;
    public static final String TOO_BIG_MESSAGE = "O arquivo é grande demais. Use um de até 10 MB.";

    private final UserService userService;
    private final MiniTaskRepository miniTaskRepository;
    private final StepAttachmentRepository stepAttachmentRepository;
    private final StepFileValidator validator;
    private final AttachmentStorage storage;
    private final TransactionTemplate transactionTemplate;

    /** A file, with the name and type it is served with. */
    public record StoredFile(byte[] bytes, String name, String contentType) {
    }

    /** A new file on one of the user's steps. The storage first, then the row; a failed row removes the bytes. */
    public StepAttachmentResponse upload(UUID miniTaskId, MultipartFile file) {
        if (file == null) throw new BusinessException(StepFileValidator.FIELD, "Escolha um arquivo.");
        if (file.getSize() > MAX_FILE_BYTES) throw new BusinessException(StepFileValidator.FIELD, TOO_BIG_MESSAGE);

        User user = userService.fetchAuthenticatedUser();
        MiniTask miniTask = miniTaskRepository.findByIdAndUser(miniTaskId, user)
                .orElseThrow(() -> new NotFoundException("Passo não encontrado."));

        byte[] bytes = readBytes(file);
        StepFileValidator.ValidFile valid = validator.validate(file.getOriginalFilename(), bytes);
        String key = StorageObjects.newFileKey(user.getId());
        storage.save(key, bytes, valid.contentType());

        try {
            return transactionTemplate.execute(status -> {
                StepAttachment attachment = new StepAttachment();
                attachment.setUser(user);
                attachment.setMiniTask(miniTask);
                attachment.setKind(AttachmentKind.FILE);
                attachment.setStorageKey(key);
                attachment.setFileName(valid.name());
                attachment.setContentType(valid.contentType());
                attachment.setSizeBytes((long) bytes.length);
                attachment.setCreatedAt(Instant.now());
                return StepAttachmentResponse.from(stepAttachmentRepository.save(attachment), null);
            });
        } catch (RuntimeException exception) {
            removeQuietly(key);
            throw exception;
        }
    }

    /** The file, also of a deleted done step. 404 when it is not one of the user's files. */
    public StoredFile load(UUID attachmentId) {
        StepAttachment attachment = stepAttachmentRepository
                .findByIdAndUser(attachmentId, userService.fetchAuthenticatedUser())
                .filter(found -> found.getKind() == AttachmentKind.FILE && found.getStorageKey() != null)
                .orElseThrow(() -> new NotFoundException("Arquivo não encontrado."));
        byte[] bytes = storage.load(attachment.getStorageKey())
                .orElseThrow(() -> new NotFoundException("Arquivo não encontrado."));
        return new StoredFile(bytes, attachment.getFileName(), attachment.getContentType());
    }

    private void removeQuietly(String key) {
        try {
            storage.delete(key);
        } catch (RuntimeException exception) {
            // The account purge removes the user's whole folder later.
            log.warn("Step file {} left in the storage after a failed save", key, exception);
        }
    }

    private static byte[] readBytes(MultipartFile file) {
        try {
            return file.getBytes();
        } catch (IOException exception) {
            throw new BusinessException(StepFileValidator.FIELD, "Não foi possível ler esse arquivo. Tente de novo.");
        }
    }
}
