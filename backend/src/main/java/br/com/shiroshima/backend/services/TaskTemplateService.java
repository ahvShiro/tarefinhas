package br.com.shiroshima.backend.services;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.shiroshima.backend.dtos.CreateTaskTemplateRequest;
import br.com.shiroshima.backend.dtos.TaskTemplateResponse;
import br.com.shiroshima.backend.exceptions.ApiErrors;
import br.com.shiroshima.backend.exceptions.ConflictException;
import br.com.shiroshima.backend.exceptions.NotFoundException;
import br.com.shiroshima.backend.models.Effort;
import br.com.shiroshima.backend.models.TaskTemplate;
import br.com.shiroshima.backend.models.User;
import br.com.shiroshima.backend.repositories.TaskTemplateRepository;
import lombok.RequiredArgsConstructor;

/**
 * Task templates of the signed-in user: list, create and delete (no edit: no screen edits a template). Up to
 * {@value TaskTemplate#MAX_PER_USER}; the next one is refused, never the oldest dropped.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TaskTemplateService {

    private final TaskTemplateRepository taskTemplateRepository;
    private final UserService userService;

    /** Newest first. */
    public List<TaskTemplateResponse> listTemplates() {
        return taskTemplateRepository.findAllByUserOrderByCreatedAtDescIdDesc(userService.fetchAuthenticatedUser())
                .stream()
                .map(TaskTemplateResponse::from)
                .toList();
    }

    @Transactional
    public TaskTemplateResponse createTemplate(CreateTaskTemplateRequest request) {
        User user = userService.fetchAuthenticatedUser();
        if (taskTemplateRepository.countByUser(user) >= TaskTemplate.MAX_PER_USER) {
            throw new ConflictException(ApiErrors.FORM,
                    "Você já tem " + TaskTemplate.MAX_PER_USER + " modelos. Apague um para salvar outro.");
        }

        TaskTemplate template = new TaskTemplate();
        template.setUser(user);
        template.setName(request.name().strip());
        template.setDescription(request.description() == null ? "" : request.description().strip());
        template.setDeadlineDays(request.deadlineDays());
        template.setEffort(request.effort() == null ? Effort.DEFAULT : request.effort());
        template.setSteps(request.steps().stream().map(String::strip).toList());
        template.setCreatedAt(Instant.now());
        return TaskTemplateResponse.from(taskTemplateRepository.save(template));
    }

    /** Soft delete. */
    @Transactional
    public void deleteTemplate(UUID templateId) {
        taskTemplateRepository.findByIdAndUser(templateId, userService.fetchAuthenticatedUser())
                .orElseThrow(() -> new NotFoundException("Modelo não encontrado."))
                .setDeletedAt(Instant.now());
    }
}
