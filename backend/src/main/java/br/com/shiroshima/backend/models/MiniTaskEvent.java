package br.com.shiroshima.backend.models;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * A change in where a step is (bank, a day, done, deleted), for the bank history (Perfil › Histórico). Each event keeps
 * the step's state AFTER the change, so the state at any moment is the last event up to it. Written in the same
 * transaction as the change (MiniTaskEventRecorder). Never changed or soft deleted; removed only with the account.
 */
@Entity
@Table(name = "mini_task_events", indexes = {
        @Index(name = "idx_mini_task_events_user_time", columnList = "user_id, occurred_at"),
        @Index(name = "idx_mini_task_events_step_time", columnList = "mini_task_id, occurred_at") })
@Getter
@Setter
@NoArgsConstructor
public class MiniTaskEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "mini_task_id", nullable = false)
    private MiniTask miniTask;

    /** The step's owner, so the history of a user is read without joins. */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private MiniTaskEventType type;

    /** The day the step was left on. Null: in the bank (or done/deleted without a day). */
    private LocalDate scheduledDate;

    @Column(nullable = false)
    private boolean done;

    @Column(nullable = false)
    private boolean deleted;

    @Column(nullable = false)
    private Instant occurredAt;

    /** Guessed when the history started (from createdAt, doneAt, deletedAt), not seen happening. */
    @Column(nullable = false)
    private boolean inferred;
}
