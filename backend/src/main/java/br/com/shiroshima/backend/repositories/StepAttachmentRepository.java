package br.com.shiroshima.backend.repositories;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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

    /**
     * Removes for good every attachment of the user, deleted ones included (native SQL, no @SQLRestriction). Only for
     * an account being removed, before its miniTasks.
     */
    @Modifying
    @Query(value = "delete from step_attachments where user_id = :userId", nativeQuery = true)
    int purgeAllOfUser(@Param("userId") UUID userId);
}
