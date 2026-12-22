package br.com.shiroshima.backend.services;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.shiroshima.backend.dtos.StepAttachmentResponse;
import br.com.shiroshima.backend.dtos.StepAttachmentResponse.ArchivedStep;
import br.com.shiroshima.backend.dtos.TextAttachmentRequest;
import br.com.shiroshima.backend.exceptions.BusinessException;
import br.com.shiroshima.backend.exceptions.NotFoundException;
import br.com.shiroshima.backend.models.AttachmentKind;
import br.com.shiroshima.backend.models.MainTask;
import br.com.shiroshima.backend.models.MiniTask;
import br.com.shiroshima.backend.models.StepAttachment;
import br.com.shiroshima.backend.models.User;
import br.com.shiroshima.backend.repositories.MainTaskRepository;
import br.com.shiroshima.backend.repositories.MiniTaskRepository;
import br.com.shiroshima.backend.repositories.StepAttachmentRepository;
import lombok.RequiredArgsConstructor;

/**
 * Step attachments (only texts for now). Rule of the done steps: when a done step is deleted, its attachments stay
 * (the gallery shows them with the step and task as they were, read from their deleted rows); when a step not done
 * is deleted, they go with it (TaskService.deleteMiniTask).
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class StepAttachmentService {

    private final StepAttachmentRepository stepAttachmentRepository;
    private final MiniTaskRepository miniTaskRepository;
    private final MainTaskRepository mainTaskRepository;
    private final UserService userService;

    /** All of the signed-in user's attachments, oldest first, those of deleted done steps included. */
    public List<StepAttachmentResponse> listAttachments() {
        return withSteps(stepAttachmentRepository.findAllByUserOrderByCreatedAtAscIdAsc(
                userService.fetchAuthenticatedUser()));
    }

    /** A new text on one of the user's steps (done or not, in the bank or scheduled). */
    @Transactional
    public StepAttachmentResponse createText(UUID miniTaskId, TextAttachmentRequest request) {
        User user = userService.fetchAuthenticatedUser();
        MiniTask miniTask = miniTaskRepository.findByIdAndUser(miniTaskId, user)
                .orElseThrow(() -> new NotFoundException("Passo não encontrado."));

        StepAttachment attachment = new StepAttachment();
        attachment.setUser(user);
        attachment.setMiniTask(miniTask);
        attachment.setKind(AttachmentKind.TEXT);
        attachment.setText(request.text());
        attachment.setCreatedAt(Instant.now());
        return StepAttachmentResponse.from(stepAttachmentRepository.save(attachment), null);
    }

    /** Edits a text, also one of a deleted done step. */
    @Transactional
    public StepAttachmentResponse updateText(UUID attachmentId, TextAttachmentRequest request) {
        StepAttachment attachment = fetchOwnAttachment(attachmentId);
        if (attachment.getKind() != AttachmentKind.TEXT) {
            throw new BusinessException("text", "Só textos podem ser editados.");
        }
        attachment.setText(request.text());
        attachment.setUpdatedAt(Instant.now());
        List<StepAttachmentResponse> response = withSteps(List.of(attachment));
        return response.isEmpty() ? StepAttachmentResponse.from(attachment, null) : response.getFirst();
    }

    /** Soft delete. */
    @Transactional
    public void deleteAttachment(UUID attachmentId) {
        fetchOwnAttachment(attachmentId).setDeletedAt(Instant.now());
    }

    private StepAttachment fetchOwnAttachment(UUID attachmentId) {
        return stepAttachmentRepository.findByIdAndUser(attachmentId, userService.fetchAuthenticatedUser())
                .orElseThrow(() -> new NotFoundException("Anexo não encontrado."));
    }

    /**
     * The responses, with `archived` for attachments of deleted done steps. Steps and tasks are read by id with
     * deleted rows included (2 queries for the whole list). An attachment whose step was deleted without being done
     * is left out (it should have gone with the step).
     */
    private List<StepAttachmentResponse> withSteps(List<StepAttachment> attachments) {
        if (attachments.isEmpty()) return List.of();

        Set<UUID> stepIds = attachments.stream()
                .map(attachment -> attachment.getMiniTask().getId())
                .collect(Collectors.toSet());
        Map<UUID, MiniTask> steps = miniTaskRepository.findAllByIdIncludingDeleted(stepIds).stream()
                .collect(Collectors.toMap(MiniTask::getId, Function.identity()));

        Set<UUID> deletedStepTaskIds = steps.values().stream()
                .filter(step -> step.getDeletedAt() != null)
                .map(step -> step.getMainTask().getId())
                .collect(Collectors.toSet());
        Map<UUID, MainTask> tasks = deletedStepTaskIds.isEmpty()
                ? Map.of()
                : mainTaskRepository.findAllByIdIncludingDeleted(deletedStepTaskIds).stream()
                        .collect(Collectors.toMap(MainTask::getId, Function.identity()));

        List<StepAttachmentResponse> responses = new ArrayList<>();
        for (StepAttachment attachment : attachments) {
            MiniTask step = steps.get(attachment.getMiniTask().getId());
            if (step == null) continue;
            if (step.getDeletedAt() == null) {
                responses.add(StepAttachmentResponse.from(attachment, null));
                continue;
            }
            MainTask task = tasks.get(step.getMainTask().getId());
            if (!step.isDone() || task == null) continue;
            responses.add(StepAttachmentResponse.from(attachment, ArchivedStep.from(step, task)));
        }
        return responses;
    }
}
