package br.com.shiroshima.backend.models;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.SQLRestriction;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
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
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * A MainTask saved to be used again: it fills the "Nova tarefa" form (name, description, steps, effort, deadline). Its
 * steps are only texts in order, not MiniTasks: a template has no day, time or "done". Up to {@value #MAX_PER_USER}
 * per user.
 */
@Entity
@Table(name = "task_templates", indexes = @Index(name = "idx_task_templates_user", columnList = "user_id"))
// Soft delete: rows with deleted_at stay in the database but no query sees them.
@SQLRestriction("deleted_at is null")
@Getter
@Setter
@NoArgsConstructor
public class TaskTemplate {

    public static final int MAX_PER_USER = 50;

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false)
    private String name;

    /** May be empty (a task needs one; a template does not). */
    @Column(nullable = false, columnDefinition = "text")
    private String description;

    /** Days after the task is created from it. Null without a deadline. */
    private Integer deadlineDays;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    @ColumnDefault("'MEDIUM'")
    private Effort effort = Effort.DEFAULT;

    /** The step texts, in order (position 0 first). */
    @ElementCollection
    @CollectionTable(name = "task_template_steps", joinColumns = @JoinColumn(name = "template_id"))
    @OrderColumn(name = "position")
    @Column(name = "text", nullable = false)
    private List<String> steps = new ArrayList<>();

    @Column(nullable = false)
    private Instant createdAt;

    /** When it was deleted. Null while it exists. */
    private Instant deletedAt;
}
