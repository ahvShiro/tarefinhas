package br.com.shiroshima.backend.repositories;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import br.com.shiroshima.backend.models.MainTask;
import br.com.shiroshima.backend.models.User;

/** Deleted MainTasks are hidden by @SQLRestriction on the entity. */
public interface MainTaskRepository extends JpaRepository<MainTask, UUID> {

    /** Only the user's own MainTask. Someone else's id finds nothing. */
    Optional<MainTask> findByIdAndUser(UUID id, User user);

    /**
     * MainTasks by id, deleted ones included (native SQL, no @SQLRestriction), for attachments of deleted done steps.
     * Only for ids already checked as the user's.
     */
    @Query(value = "select * from main_tasks where id in (:ids)", nativeQuery = true)
    List<MainTask> findAllByIdIncludingDeleted(@Param("ids") Collection<UUID> ids);

    /**
     * Removes for good every MainTask of the user, deleted ones included (native SQL, no @SQLRestriction). Only for an
     * account being removed; its miniTasks must be removed first.
     */
    @Modifying
    @Query(value = "delete from main_tasks where user_id = :userId", nativeQuery = true)
    int purgeAllOfUser(@Param("userId") UUID userId);
}
