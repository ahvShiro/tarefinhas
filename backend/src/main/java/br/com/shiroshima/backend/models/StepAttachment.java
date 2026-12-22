package br.com.shiroshima.backend.models;

import java.time.Instant;
import java.util.UUID;

import org.hibernate.annotations.SQLRestriction;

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
 * What a person attaches to a step to show how it was done: a text, a photo or a file (one table for the 3 kinds). It belongs to the step's owner, kept here too so access checks and the account purge do not
 * go through the step, which may be deleted: attachments of a done step stay after the step is deleted. The bytes of a
 * photo or file are not here but in the attachment storage (R2), under {@code storageKey}.
 */
@Entity
@Table(name = "step_attachments", indexes = {
        @Index(name = "idx_step_attachments_user", columnList = "user_id"),
        @Index(name = "idx_step_attachments_mini_task", columnList = "mini_task_id")
})
// Soft delete: rows with deleted_at stay in the database but no query sees them.
@SQLRestriction("deleted_at is null")
@Getter
@Setter
@NoArgsConstructor
public class StepAttachment {

    public static final int MAX_TEXT_LENGTH = 5000;

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    /** Only read by id: the step may be deleted (soft), and loading it through JPA would find nothing. */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "mini_task_id", nullable = false)
    private MiniTask miniTask;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private AttachmentKind kind;

    /** The text, as the person wrote it (spaces at the ends kept). Only for kind TEXT. */
    @Column(length = MAX_TEXT_LENGTH)
    private String text;

    /**
     * Where the bytes are in the attachment storage (photo: {@code <user id>/<random id>}, a JPEG and a thumbnail;
     * file: {@code <user id>/files/<random id>}; services/StorageObjects). Only for kinds PHOTO and FILE.
     */
    @Column(length = 100)
    private String storageKey;

    /** Size of the saved photo in pixels (after it was scaled down). Only for kind PHOTO. */
    private Integer width;
    private Integer height;

    /** Bytes taken in the storage (photo and thumbnail, or the file), for a future limit per account. */
    private Long sizeBytes;

    /** The name the person gave the file, cleaned (StepFileValidator). Only for kind FILE. */
    @Column(length = 150)
    private String fileName;

    /** The type the file is served with, from its extension (never from the client). Only for kind FILE. */
    @Column(length = 100)
    private String contentType;

    @Column(nullable = false)
    private Instant createdAt;

    /** When the text was last edited. Null while it was not. */
    private Instant updatedAt;

    /** When it was deleted. Null while it exists. */
    private Instant deletedAt;
}
