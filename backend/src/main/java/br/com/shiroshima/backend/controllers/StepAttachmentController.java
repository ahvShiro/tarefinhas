package br.com.shiroshima.backend.controllers;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import br.com.shiroshima.backend.dtos.StepAttachmentResponse;
import br.com.shiroshima.backend.dtos.TextAttachmentRequest;
import br.com.shiroshima.backend.services.StepAttachmentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

/**
 * Step attachments. Created inside a step (the step is part of what is created); after that each one is found by its
 * own id, because an attachment of a done step outlives the step.
 */
@RestController
@RequiredArgsConstructor
public class StepAttachmentController {

    private final StepAttachmentService stepAttachmentService;

    @GetMapping("/attachments")
    public List<StepAttachmentResponse> listAttachments() {
        return stepAttachmentService.listAttachments();
    }

    @PostMapping("/mini-tasks/{id}/attachments/texts")
    @ResponseStatus(HttpStatus.CREATED)
    public StepAttachmentResponse createText(@PathVariable UUID id, @Valid @RequestBody TextAttachmentRequest request) {
        return stepAttachmentService.createText(id, request);
    }

    /** Only texts can be edited. */
    @PatchMapping("/attachments/{id}")
    public StepAttachmentResponse updateText(@PathVariable UUID id, @Valid @RequestBody TextAttachmentRequest request) {
        return stepAttachmentService.updateText(id, request);
    }

    /** Soft delete. */
    @DeleteMapping("/attachments/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteAttachment(@PathVariable UUID id) {
        stepAttachmentService.deleteAttachment(id);
    }
}
