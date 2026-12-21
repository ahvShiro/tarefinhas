package br.com.shiroshima.backend.repositories;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import br.com.shiroshima.backend.models.User;

/**
 * Deleted accounts are hidden by @SQLRestriction on the entity. The native queries below are the only ones that see
 * them: the restriction does not apply to native SQL. "cutoff" is now minus the grace period: an account deleted after
 * it can still be restored, one deleted at or before it is removed for good.
 */
public interface UserRepository extends JpaRepository<User, UUID> {

    Optional<User> findByEmail(String email);

    /** Any account with this e-mail, deleted ones included: a deleted account keeps its e-mail until it is removed. */
    @Query(value = "select exists (select 1 from users where email = :email)", nativeQuery = true)
    boolean existsByEmailIncludingDeleted(@Param("email") String email);

    /** The deleted account with this e-mail that can still be restored. */
    @Query(value = "select * from users where email = :email and deleted_at > :cutoff", nativeQuery = true)
    Optional<User> findRestorableByEmail(@Param("email") String email, @Param("cutoff") Instant cutoff);

    /** Takes the account back from the deleted ones, if it is still in the grace period. Returns the rows changed. */
    @Modifying
    @Query(value = "update users set deleted_at = null where id = :id and deleted_at > :cutoff", nativeQuery = true)
    int restore(@Param("id") UUID id, @Param("cutoff") Instant cutoff);

    /** Ids of the deleted accounts whose grace period is over. */
    @Query(value = "select id from users where deleted_at <= :cutoff", nativeQuery = true)
    List<UUID> findIdsToPurge(@Param("cutoff") Instant cutoff);

    /** Removes the account for good, only if its grace period is over. Its tasks must be removed first. */
    @Modifying
    @Query(value = "delete from users where id = :id and deleted_at <= :cutoff", nativeQuery = true)
    int purge(@Param("id") UUID id, @Param("cutoff") Instant cutoff);
}
