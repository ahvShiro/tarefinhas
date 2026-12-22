package br.com.shiroshima.backend.dtos;

import java.time.Instant;
import java.util.UUID;

import br.com.shiroshima.backend.models.AttachmentKind;
import br.com.shiroshima.backend.models.MainTask;
import br.com.shiroshima.backend.models.MiniTask;
import br.com.shiroshima.backend.models.StepAttachment;

/** A step attachment, as the gallery and the step detail show it. */
public record StepAttachmentResponse(
        UUID id,
        UUID miniTaskId,
        AttachmentKind kind,
        /** Only for texts. */
        String text,
        /** Size of the photo in pixels. Only for photos. */
        Integer width,
        Integer height,
        /** The file's name, size in bytes and type. Only for files. */
        String name,
        Long size,
        String contentType,
        Instant createdAt,
        /** Null while the text was not edited. */
        Instant updatedAt,
        /** Null while the step exists. Set when the step was done and then deleted: its step and task as they were. */
        ArchivedStep archived) {

    /** A done step that was deleted, and its MainTask, read from their deleted rows. */
    public record ArchivedStep(
            String stepText,
            int stepPosition,
            UUID mainTaskId,
            String mainTaskName,
            String mainTaskDescription,
            String mainTaskColor,
            Instant doneAt) {

        public static ArchivedStep from(MiniTask miniTask, MainTask mainTask) {
            return new ArchivedStep(
                    miniTask.getText(),
                    miniTask.getPosition(),
                    mainTask.getId(),
                    mainTask.getName(),
                    mainTask.getDescription(),
                    mainTask.getColor(),
                    // Done steps have doneAt; the deletion time only covers an old row without it.
                    miniTask.getDoneAt() != null ? miniTask.getDoneAt() : miniTask.getDeletedAt());
        }
    }

    public static StepAttachmentResponse from(StepAttachment attachment, ArchivedStep archived) {
        return new StepAttachmentResponse(
                attachment.getId(),
                attachment.getMiniTask().getId(),
                attachment.getKind(),
                attachment.getText(),
                attachment.getWidth(),
                attachment.getHeight(),
                attachment.getFileName(),
                attachment.getKind() == AttachmentKind.FILE ? attachment.getSizeBytes() : null,
                attachment.getContentType(),
                attachment.getCreatedAt(),
                attachment.getUpdatedAt(),
                archived);
    }
}
