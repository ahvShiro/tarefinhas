package br.com.shiroshima.backend.dtos;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import br.com.shiroshima.backend.models.Effort;
import br.com.shiroshima.backend.models.TaskTemplate;

/** A task template, as the "Usar modelo" list shows it. */
public record TaskTemplateResponse(
        UUID id,
        String name,
        String description,
        List<String> steps,
        Effort effort,
        /** Null without a deadline. */
        Integer deadlineDays,
        Instant createdAt) {

    public static TaskTemplateResponse from(TaskTemplate template) {
        return new TaskTemplateResponse(
                template.getId(),
                template.getName(),
                template.getDescription(),
                List.copyOf(template.getSteps()),
                template.getEffort(),
                template.getDeadlineDays(),
                template.getCreatedAt());
    }
}
