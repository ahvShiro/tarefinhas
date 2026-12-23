package br.com.shiroshima.backend.controllers;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.UUID;

import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import br.com.shiroshima.backend.dtos.StepAttachmentResponse;
import br.com.shiroshima.backend.dtos.TextAttachmentRequest;
import br.com.shiroshima.backend.services.StepAttachmentService;
import br.com.shiroshima.backend.services.StepFileService;
import br.com.shiroshima.backend.services.StepPhotoService;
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
    private final StepPhotoService stepPhotoService;
    private final StepFileService stepFileService;

    @GetMapping("/attachments")
    public List<StepAttachmentResponse> listAttachments() {
        return stepAttachmentService.listAttachments();
    }

    @PostMapping("/mini-tasks/{id}/attachments/texts")
    @ResponseStatus(HttpStatus.CREATED)
    public StepAttachmentResponse createText(@PathVariable UUID id, @Valid @RequestBody TextAttachmentRequest request) {
        return stepAttachmentService.createText(id, request);
    }

    /**
     * multipart/form-data with the image in "photo" (JPEG, PNG, GIF or WebP, up to 20 MB). The API keeps a smaller
     * JPEG and a thumbnail, never the original.
     */
    @PostMapping(path = "/mini-tasks/{id}/attachments/photos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public StepAttachmentResponse uploadPhoto(@PathVariable UUID id, @RequestPart("photo") MultipartFile photo) {
        return stepPhotoService.upload(id, photo);
    }

    /**
     * The photo as JPEG: ?size=full (default) or ?size=thumb. The photo of an attachment never changes, so the browser
     * may keep it for a year; "private": only this browser, never a shared cache. ?download=true asks the browser to
     * save it as a file instead of showing it.
     */
    @GetMapping("/attachments/{id}/photo")
    public ResponseEntity<byte[]> getPhoto(
            @PathVariable UUID id,
            @RequestParam(defaultValue = "full") String size,
            @RequestParam(defaultValue = "false") boolean download) {
        ResponseEntity.BodyBuilder response = ResponseEntity.ok()
                .contentType(MediaType.IMAGE_JPEG)
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePrivate().immutable());
        if (download) {
            response.header(HttpHeaders.CONTENT_DISPOSITION,
                    ContentDisposition.attachment().filename("foto-" + id + ".jpg").build().toString());
        }
        return response.body(stepPhotoService.load(id, size));
    }

    /**
     * multipart/form-data with the document in "file" (PDF, .txt, .md, .csv, Office or OpenDocument, up to 25 MB),
     * kept as it came.
     */
    @PostMapping(path = "/mini-tasks/{id}/attachments/files", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public StepAttachmentResponse uploadFile(@PathVariable UUID id, @RequestPart("file") MultipartFile file) {
        return stepFileService.upload(id, file);
    }

    /**
     * The file, always as a download with the name the person gave it, never as a page: nosniff (Spring Security) and
     * a sandbox, in case a browser opens it anyway. A Resource body lets Spring answer a Range request (206), so a
     * download can be resumed. Like the photos, a file never changes: cached for a year by this browser.
     */
    @GetMapping("/attachments/{id}/file")
    public ResponseEntity<Resource> getFile(@PathVariable UUID id) {
        StepFileService.StoredFile file = stepFileService.load(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(file.contentType()))
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePrivate().immutable())
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(file.name(), StandardCharsets.UTF_8).build().toString())
                .header("Content-Security-Policy", "sandbox")
                .body(new ByteArrayResource(file.bytes()));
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
