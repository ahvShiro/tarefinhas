package br.com.shiroshima.backend.repositories;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import br.com.shiroshima.backend.models.TaskTemplate;
import br.com.shiroshima.backend.models.User;

/** Deleted templates are hidden by @SQLRestriction on the entity. */
public interface TaskTemplateRepository extends JpaRepository<TaskTemplate, UUID> {

    /** The user's templates, newest first, with their steps in the same query. */
    @EntityGraph(attributePaths = "steps")
    List<TaskTemplate> findAllByUserOrderByCreatedAtDescIdDesc(User user);

    /** Only the user's own template. Someone else's id finds nothing. */
    Optional<TaskTemplate> findByIdAndUser(UUID id, User user);

    long countByUser(User user);

    /**
     * Removes for good every template of the user and their steps, deleted ones included (native SQL, no
     * @SQLRestriction). Only for an account being removed.
     */
    @Modifying
    @Query(value = """
            delete from task_template_steps where template_id in (select id from task_templates where user_id = :userId)
            """, nativeQuery = true)
    int purgeStepsOfUser(@Param("userId") UUID userId);

    @Modifying
    @Query(value = "delete from task_templates where user_id = :userId", nativeQuery = true)
    int purgeAllOfUser(@Param("userId") UUID userId);
}
