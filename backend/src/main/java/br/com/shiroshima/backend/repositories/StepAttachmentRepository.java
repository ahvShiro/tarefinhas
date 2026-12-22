package br.com.shiroshima.backend.repositories;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import br.com.shiroshima.backend.models.MainTask;
import br.com.shiroshima.backend.models.MiniTask;
import br.com.shiroshima.backend.models.StepAttachment;
import br.com.shiroshima.backend.models.User;

/** Deleted attachments are hidden by @SQLRestriction on the entity. */
public interface StepAttachmentRepository extends JpaRepository<StepAttachment, UUID> {

    /** All of the user's attachments, oldest first. Their steps may be deleted: read them by id, not by join. */
    List<StepAttachment> findAllByUserOrderByCreatedAtAscIdAsc(User user);

    /** Only the user's own attachment. Someone else's id finds nothing. */
    Optional<StepAttachment> findByIdAndUser(UUID id, User user);

    /** A step not done is being deleted: its attachments go with it (soft delete). */
    @Modifying
    @Query("""
            update StepAttachment attachment set attachment.deletedAt = :now
            where attachment.miniTask = :miniTask and attachment.deletedAt is null
            """)
    int deleteAllOfMiniTask(@Param("miniTask") MiniTask miniTask, @Param("now") Instant now);

    /** A photo or file whose bytes are still in the storage: its row id, its kind (PHOTO, FILE) and its key there. */
    interface StoredAttachment {
        UUID getId();

        String getKind();

        String getStorageKey();
    }

    /**
     * Photos and files deleted (soft) before the cutoff whose bytes are still in the storage (native SQL:
     * @SQLRestriction hides deleted rows). For the cleanup job, which removes the bytes and then the row.
     */
    @Query(value = """
            select id as "id", kind as "kind", storage_key as "storageKey" from step_attachments
            where storage_key is not null and deleted_at is not null and deleted_at < :cutoff
            """, nativeQuery = true)
    List<StoredAttachment> findStoredDeletedBefore(@Param("cutoff") Instant cutoff);

    /** Removes for good a deleted (soft) attachment, after its bytes left the storage. */
    @Modifying
    @Query(value = "delete from step_attachments where id = :id and deleted_at is not null", nativeQuery = true)
    int purgeDeleted(@Param("id") UUID id);

    /**
     * "Excluir tarefa": the attachments of the MainTask's steps not done go with them (soft delete); those of done
     * steps stay. Call before the steps are deleted: the subquery only sees steps not deleted yet.
     */
    @Modifying
    @Query("""
            update StepAttachment attachment set attachment.deletedAt = :now
            where attachment.deletedAt is null and attachment.miniTask in (
                select miniTask from MiniTask miniTask where miniTask.mainTask = :mainTask and miniTask.done = false)
            """)
    int deleteAllOfStepsNotDone(@Param("mainTask") MainTask mainTask, @Param("now") Instant now);

    /**
     * Removes for good every attachment of the user, deleted ones included (native SQL, no @SQLRestriction). Only for
     * an account being removed, before its miniTasks.
     */
    @Modifying
    @Query(value = "delete from step_attachments where user_id = :userId", nativeQuery = true)
    int purgeAllOfUser(@Param("userId") UUID userId);
}
