package br.com.shiroshima.backend.controllers;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import br.com.shiroshima.backend.dtos.CreateTaskTemplateRequest;
import br.com.shiroshima.backend.dtos.TaskTemplateResponse;
import br.com.shiroshima.backend.services.TaskTemplateService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

/** Task templates ("Usar modelo", "Salvar como modelo"). No edit route: no screen edits a template. */
@RestController
@RequestMapping("/task-templates")
@RequiredArgsConstructor
public class TaskTemplateController {

    private final TaskTemplateService taskTemplateService;

    @GetMapping
    public List<TaskTemplateResponse> listTemplates() {
        return taskTemplateService.listTemplates();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TaskTemplateResponse createTemplate(@Valid @RequestBody CreateTaskTemplateRequest request) {
        return taskTemplateService.createTemplate(request);
    }

    /** Soft delete. */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTemplate(@PathVariable UUID id) {
        taskTemplateService.deleteTemplate(id);
    }
}
