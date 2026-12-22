package br.com.shiroshima.backend.controllers;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import br.com.shiroshima.backend.dtos.CreateMainTaskRequest;
import br.com.shiroshima.backend.dtos.CreateMiniTaskRequest;
import br.com.shiroshima.backend.dtos.UpdateMainTaskRequest;
import br.com.shiroshima.backend.dtos.MiniTaskGroupResponse;
import br.com.shiroshima.backend.dtos.MiniTaskGroupResponse.MainTaskSummary;
import br.com.shiroshima.backend.dtos.MiniTaskGroupResponse.MiniTaskSummary;
import br.com.shiroshima.backend.services.TaskService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/main-tasks")
@RequiredArgsConstructor
public class MainTaskController {

    private final TaskService taskService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public MiniTaskGroupResponse createMainTask(@Valid @RequestBody CreateMainTaskRequest request) {
        return taskService.createMainTask(request);
    }

    /** "Editar tarefa": changes only the fields in the body. */
    @PatchMapping("/{id}")
    public MainTaskSummary updateMainTask(@PathVariable UUID id, @Valid @RequestBody UpdateMainTaskRequest request) {
        return taskService.updateMainTask(id, request);
    }

    /** "Excluir tarefa": soft delete of the MainTask with all its steps, in one transaction. */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMainTask(@PathVariable UUID id) {
        taskService.deleteMainTask(id);
    }

    @PostMapping("/{id}/mini-tasks")
    @ResponseStatus(HttpStatus.CREATED)
    public MiniTaskSummary createMiniTask(@PathVariable UUID id, @Valid @RequestBody CreateMiniTaskRequest request) {
        return taskService.createMiniTask(id, request);
    }
}
