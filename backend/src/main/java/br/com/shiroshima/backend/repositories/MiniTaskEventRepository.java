package br.com.shiroshima.backend.repositories;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import br.com.shiroshima.backend.models.MiniTaskEvent;
import br.com.shiroshima.backend.models.User;

/** Events are only added (and removed with the account). Native queries see deleted steps and tasks too. */
public interface MiniTaskEventRepository extends JpaRepository<MiniTaskEvent, UUID> {

    /**
     * "Excluir tarefa": a DELETED event for every step of the MainTask not deleted yet, in one insert. Call before
     * the steps are deleted: it reads their state (day, done) as they are.
     */
    @Modifying
    @Query(value = """
            insert into mini_task_events
                (id, mini_task_id, user_id, type, scheduled_date, done, deleted, occurred_at, inferred)
            select gen_random_uuid(), step.id, :userId, 'DELETED', step.scheduled_date, step.done, true, :now, false
            from mini_tasks step
            where step.main_task_id = :mainTaskId and step.deleted_at is null
            """, nativeQuery = true)
    int insertDeletedOfMainTask(@Param("mainTaskId") UUID mainTaskId, @Param("userId") UUID userId,
            @Param("now") Instant now);

    /**
     * The user's steps that were in the task bank at `at`: their last event up to then left them not done, not
     * deleted and without a day. Ties (same instant) go to the latest id.
     */
    @Query(value = """
            select last.mini_task_id from (
                select distinct on (event.mini_task_id) event.mini_task_id, event.scheduled_date, event.done, event.deleted
                from mini_task_events event
                where event.user_id = :userId and event.occurred_at <= :at
                order by event.mini_task_id, event.occurred_at desc, event.id desc
            ) last
            where not last.done and not last.deleted and last.scheduled_date is null
            """, nativeQuery = true)
    List<UUID> findBankStepIdsAt(@Param("userId") UUID userId, @Param("at") Instant at);

    /** When the user's history became exact: the BASELINE moment, or null when it was exact from the start. */
    @Query("""
            select max(event.occurredAt) from MiniTaskEvent event
            where event.user = :user and event.type = br.com.shiroshima.backend.models.MiniTaskEventType.BASELINE
            """)
    Instant findExactSince(@Param("user") User user);

    /**
     * Steps without any event (all of them, the first time the history runs): their history is guessed from
     * createdAt, doneAt and deletedAt, plus a BASELINE with their state now. One statement, so it sees each step once.
     * Steps created later always get events with them, so later runs find nothing.
     */
    @Modifying
    @Query(value = """
            insert into mini_task_events
                (id, mini_task_id, user_id, type, scheduled_date, done, deleted, occurred_at, inferred)
            with pending as (
                select step.id, task.user_id, step.scheduled_date, step.done, step.done_at, step.created_at,
                       step.deleted_at
                from mini_tasks step
                join main_tasks task on task.id = step.main_task_id
                where not exists (select 1 from mini_task_events event where event.mini_task_id = step.id)
            )
            select gen_random_uuid(), id, user_id, 'CREATED', null, false, false, created_at, true from pending
            union all
            select gen_random_uuid(), id, user_id, 'DONE', scheduled_date, true, false, done_at, true
            from pending where done and done_at is not null
            union all
            select gen_random_uuid(), id, user_id, 'DELETED', scheduled_date, done, true, deleted_at, true
            from pending where deleted_at is not null
            union all
            select gen_random_uuid(), id, user_id, 'BASELINE', scheduled_date, done, deleted_at is not null,
                   greatest(:now, created_at, coalesce(done_at, created_at), coalesce(deleted_at, created_at)), true
            from pending
            """, nativeQuery = true)
    int backfill(@Param("now") Instant now);

    /** Removes for good every event of the user. Only for an account being removed, before its steps. */
    @Modifying
    @Query(value = "delete from mini_task_events where user_id = :userId", nativeQuery = true)
    int purgeAllOfUser(@Param("userId") UUID userId);
}
