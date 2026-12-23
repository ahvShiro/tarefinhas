package br.com.shiroshima.backend.services;

import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.shiroshima.backend.dtos.BankHistoryResponse;
import br.com.shiroshima.backend.dtos.MiniTaskGroupResponse;
import br.com.shiroshima.backend.dtos.MiniTaskGroupResponse.MainTaskSummary;
import br.com.shiroshima.backend.dtos.MiniTaskGroupResponse.MiniTaskSummary;
import br.com.shiroshima.backend.exceptions.BusinessException;
import br.com.shiroshima.backend.models.MainTask;
import br.com.shiroshima.backend.models.MiniTask;
import br.com.shiroshima.backend.models.User;
import br.com.shiroshima.backend.repositories.MainTaskRepository;
import br.com.shiroshima.backend.repositories.MiniTaskEventRepository;
import br.com.shiroshima.backend.repositories.MiniTaskRepository;
import lombok.RequiredArgsConstructor;

/** Perfil › Histórico: what was in the task bank at a moment, read from the step events (MiniTaskEvent). */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class BankHistoryService {

    private static final String AT_FIELD = "at";
    private static final String AT_MESSAGE = "Escolha um dia válido.";

    private final MiniTaskEventRepository miniTaskEventRepository;
    private final MiniTaskRepository miniTaskRepository;
    private final MainTaskRepository mainTaskRepository;
    private final UserService userService;

    /**
     * The bank at `at` (an ISO-8601 instant: the client sends the end of the day in its own time zone). A moment
     * still to come is read as now. Steps and tasks deleted later still show, as they were in the bank then.
     */
    public BankHistoryResponse bankAt(String atParam) {
        Instant at = parseAt(atParam);
        Instant now = Instant.now();
        if (at.isAfter(now)) at = now;

        User user = userService.fetchAuthenticatedUser();
        Instant exactSince = miniTaskEventRepository.findExactSince(user);
        List<UUID> stepIds = miniTaskEventRepository.findBankStepIdsAt(user.getId(), at);
        if (stepIds.isEmpty()) return new BankHistoryResponse(exactSince, List.of());

        // Events are only written for the user's own steps (user_id), so these ids are theirs.
        List<MiniTask> steps = miniTaskRepository.findAllByIdIncludingDeleted(stepIds);
        // The task id comes from the proxy without loading it (a deleted task would not load through it).
        Map<UUID, MainTask> tasks = mainTaskRepository
                .findAllByIdIncludingDeleted(steps.stream().map(step -> step.getMainTask().getId()).distinct().toList())
                .stream()
                .collect(Collectors.toMap(MainTask::getId, Function.identity()));

        Map<UUID, List<MiniTask>> stepsByTask = steps.stream()
                .sorted(Comparator.comparingInt(MiniTask::getPosition))
                .collect(Collectors.groupingBy(step -> step.getMainTask().getId(), LinkedHashMap::new,
                        Collectors.toList()));
        List<MiniTaskGroupResponse> groups = tasks.values().stream()
                .sorted(Comparator.comparing(MainTask::getCreatedAt).thenComparing(MainTask::getId))
                .map(task -> new MiniTaskGroupResponse(
                        MainTaskSummary.from(task),
                        stepsByTask.getOrDefault(task.getId(), List.of()).stream().map(MiniTaskSummary::from).toList()))
                .toList();
        return new BankHistoryResponse(exactSince, groups);
    }

    private static Instant parseAt(String atParam) {
        if (atParam == null || atParam.isBlank()) throw new BusinessException(AT_FIELD, AT_MESSAGE);
        try {
            return Instant.parse(atParam.strip());
        } catch (DateTimeParseException exception) {
            throw new BusinessException(AT_FIELD, AT_MESSAGE);
        }
    }
}
