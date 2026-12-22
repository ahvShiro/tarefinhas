package br.com.shiroshima.backend.services;

import java.time.Instant;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import br.com.shiroshima.backend.configs.AttachmentProperties;
import br.com.shiroshima.backend.models.AttachmentKind;
import br.com.shiroshima.backend.repositories.AttachmentStorage;
import br.com.shiroshima.backend.repositories.StepAttachmentRepository;
import br.com.shiroshima.backend.repositories.StepAttachmentRepository.StoredAttachment;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * Removes for good the step photos and files deleted (soft) more than the retention ago: first their bytes in the
 * storage, then their rows. Soft delete only marks the row, so without this the bytes would stay in R2 forever; the
 * retention (7 days) is a safety net to bring back one deleted by mistake. Deleted means: deleted by the person, or
 * with a step that was not done. Attachments of a done step that was deleted are not deleted, so they stay; texts
 * have no bytes outside the database and are left as they are. Runs every cleanup interval. One the storage did not
 * remove stays and is tried again on the next run; the log has only ids.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AttachmentCleanupService {

    private final StepAttachmentRepository stepAttachmentRepository;
    private final AttachmentStorage storage;
    private final AttachmentProperties attachments;
    private final TransactionTemplate transactionTemplate;

    @Scheduled(initialDelayString = "PT2M", fixedDelayString = "${attachments.cleanup-interval}")
    public void removeDeletedAttachments() {
        Instant cutoff = attachments.cutoff(Instant.now());
        int removed = 0;
        for (StoredAttachment attachment : stepAttachmentRepository.findStoredDeletedBefore(cutoff)) {
            try {
                // The bytes first: if the storage fails, the row stays and the next run tries again. Removing what
                // is not there is no error, so trying again is safe.
                AttachmentKind kind = AttachmentKind.valueOf(attachment.getKind());
                for (String object : StorageObjects.allOf(kind, attachment.getStorageKey())) storage.delete(object);
                transactionTemplate.executeWithoutResult(
                        status -> stepAttachmentRepository.purgeDeleted(attachment.getId()));
                removed++;
            } catch (RuntimeException exception) {
                log.warn("Deleted step attachment {} kept: it could not be removed", attachment.getId(), exception);
            }
        }
        if (removed > 0) log.info("{} deleted step attachments removed for good", removed);
    }
}
