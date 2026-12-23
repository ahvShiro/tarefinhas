package br.com.shiroshima.backend.services;

import java.time.Instant;
import java.util.UUID;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import br.com.shiroshima.backend.configs.AccountDeletionProperties;
import br.com.shiroshima.backend.exceptions.StorageUnavailableException;
import br.com.shiroshima.backend.repositories.AttachmentStorage;
import br.com.shiroshima.backend.repositories.MainTaskRepository;
import br.com.shiroshima.backend.repositories.MiniTaskEventRepository;
import br.com.shiroshima.backend.repositories.MiniTaskRepository;
import br.com.shiroshima.backend.repositories.ProfilePhotoStorage;
import br.com.shiroshima.backend.repositories.StepAttachmentRepository;
import br.com.shiroshima.backend.repositories.TaskTemplateRepository;
import br.com.shiroshima.backend.repositories.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * Removes for good the accounts deleted more than the grace period ago: the profile photo and the step photos and
 * files in the storage, then the step attachments, the task templates, the bank history, the steps, the tasks
 * (deleted ones too) and the user, in one transaction per account. Runs every purge interval.
 * An account that fails (the storage did not answer) stays and is tried again on the next run. The log has only ids,
 * never e-mails.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AccountPurgeService {

    private final UserRepository userRepository;
    private final MainTaskRepository mainTaskRepository;
    private final MiniTaskRepository miniTaskRepository;
    private final MiniTaskEventRepository miniTaskEventRepository;
    private final StepAttachmentRepository stepAttachmentRepository;
    private final TaskTemplateRepository taskTemplateRepository;
    private final ProfilePhotoStorage profilePhotoStorage;
    private final AttachmentStorage attachmentStorage;
    private final AccountDeletionProperties accountDeletion;
    private final TransactionTemplate transactionTemplate;

    @Scheduled(initialDelayString = "PT1M", fixedDelayString = "${account.deletion.purge-interval}")
    public void purgeExpiredAccounts() {
        // One cutoff for the whole run. A restore needs deleted_at after the cutoff of its own (later) time, so an
        // account found here can no longer be restored.
        Instant cutoff = accountDeletion.cutoff(Instant.now());
        for (UUID userId : userRepository.findIdsToPurge(cutoff)) {
            try {
                purge(userId, cutoff);
            } catch (StorageUnavailableException exception) {
                log.warn("Deleted account {} kept: its photos could not be removed", userId, exception.getCause());
            } catch (RuntimeException exception) {
                log.error("Deleted account {} could not be removed", userId, exception);
            }
        }
    }

    private void purge(UUID userId, Instant cutoff) {
        // The photos first: if the storage fails, the rows stay and the next run tries again. Removing a photo that
        // is not there is no error, so trying again is safe.
        profilePhotoStorage.delete(userId);
        attachmentStorage.deleteAllOfUser(userId);
        transactionTemplate.executeWithoutResult(status -> {
            stepAttachmentRepository.purgeAllOfUser(userId);
            taskTemplateRepository.purgeStepsOfUser(userId);
            taskTemplateRepository.purgeAllOfUser(userId);
            miniTaskEventRepository.purgeAllOfUser(userId);
            miniTaskRepository.purgeAllOfUser(userId);
            mainTaskRepository.purgeAllOfUser(userId);
            userRepository.purge(userId, cutoff);
        });
        log.info("Deleted account {} removed for good", userId);
    }
}
