package br.com.shiroshima.backend.repositories;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import br.com.shiroshima.backend.models.MainTask;
import br.com.shiroshima.backend.models.MiniTask;
import br.com.shiroshima.backend.models.User;

/** Deleted miniTasks are hidden by @SQLRestriction on the entity. */
public interface MiniTaskRepository extends JpaRepository<MiniTask, UUID> {

    /** The user's miniTasks with their MainTask in a single query, grouped by MainTask in step order. */
    @Query("""
            select miniTask from MiniTask miniTask
            join fetch miniTask.mainTask mainTask
            where mainTask.user = :user and mainTask.deletedAt is null
            order by mainTask.createdAt, mainTask.id, miniTask.position
            """)
    List<MiniTask> findAllWithMainTaskByUser(@Param("user") User user);

    /** Only a miniTask of the user's own MainTasks. Someone else's id finds nothing. */
    @Query("""
            select miniTask from MiniTask miniTask
            join fetch miniTask.mainTask mainTask
            where miniTask.id = :id and mainTask.user = :user and mainTask.deletedAt is null
            """)
    Optional<MiniTask> findByIdAndUser(@Param("id") UUID id, @Param("user") User user);

    long countByMainTask(MainTask mainTask);

    /** Highest step position in the MainTask, or 0 without steps. */
    @Query("select coalesce(max(miniTask.position), 0) from MiniTask miniTask where miniTask.mainTask = :mainTask")
    int findMaxPosition(@Param("mainTask") MainTask mainTask);

    /** "Excluir tarefa": every step of the MainTask is deleted (soft) at the same time, in one update. */
    @Modifying
    @Query("""
            update MiniTask miniTask set miniTask.deletedAt = :now
            where miniTask.mainTask = :mainTask and miniTask.deletedAt is null
            """)
    int deleteAllOfMainTask(@Param("mainTask") MainTask mainTask, @Param("now") Instant now);

    /**
     * MiniTasks by id, deleted ones included (native SQL, no @SQLRestriction): attachments of done steps outlive the
     * step. Only for ids already checked as the user's (from their own attachments).
     */
    @Query(value = "select * from mini_tasks where id in (:ids)", nativeQuery = true)
    List<MiniTask> findAllByIdIncludingDeleted(@Param("ids") Collection<UUID> ids);

    /**
     * Removes for good every miniTask of the user's MainTasks, deleted ones included (native SQL, no @SQLRestriction).
     * Only for an account being removed.
     */
    @Modifying
    @Query(value = "delete from mini_tasks where main_task_id in (select id from main_tasks where user_id = :userId)",
            nativeQuery = true)
    int purgeAllOfUser(@Param("userId") UUID userId);
}
