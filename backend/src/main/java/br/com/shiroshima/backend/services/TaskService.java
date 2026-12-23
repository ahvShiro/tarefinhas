package br.com.shiroshima.backend.services;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.shiroshima.backend.dtos.CreateMainTaskRequest;
import br.com.shiroshima.backend.dtos.CreateMiniTaskRequest;
import br.com.shiroshima.backend.dtos.UpdateMainTaskRequest;
import br.com.shiroshima.backend.dtos.MiniTaskGroupResponse;
import br.com.shiroshima.backend.dtos.MiniTaskGroupResponse.MainTaskSummary;
import br.com.shiroshima.backend.dtos.MiniTaskGroupResponse.MiniTaskSummary;
import br.com.shiroshima.backend.dtos.UpdateMiniTaskRequest;
import br.com.shiroshima.backend.exceptions.BusinessException;
import br.com.shiroshima.backend.exceptions.NotFoundException;
import br.com.shiroshima.backend.models.ColorPalette;
import br.com.shiroshima.backend.models.Effort;
import br.com.shiroshima.backend.models.MainTask;
import br.com.shiroshima.backend.models.MiniTask;
import br.com.shiroshima.backend.models.MiniTaskEventType;
import br.com.shiroshima.backend.models.User;
import br.com.shiroshima.backend.repositories.MainTaskRepository;
import br.com.shiroshima.backend.repositories.MiniTaskRepository;
import br.com.shiroshima.backend.repositories.StepAttachmentRepository;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TaskService {

    private final MainTaskRepository mainTaskRepository;
    private final MiniTaskRepository miniTaskRepository;
    private final StepAttachmentRepository stepAttachmentRepository;
    private final UserService userService;
    private final MiniTaskEventRecorder miniTaskEventRecorder;

    /** The signed-in user's miniTasks grouped by MainTask. Keeps the query order (oldest MainTask first, steps in order). */
    public List<MiniTaskGroupResponse> listMiniTaskGroups() {
        Map<MainTask, List<MiniTaskSummary>> groups = new LinkedHashMap<>();
        User user = userService.fetchAuthenticatedUser();
        for (MiniTask miniTask : miniTaskRepository.findAllWithMainTaskByUser(user)) {
            groups.computeIfAbsent(miniTask.getMainTask(), mainTask -> new ArrayList<>())
                    .add(MiniTaskSummary.from(miniTask));
        }
        return groups.entrySet().stream()
                .map(group -> new MiniTaskGroupResponse(MainTaskSummary.from(group.getKey()), group.getValue()))
                .toList();
    }

    /** Saves the MainTask and one MiniTask per form step, in a single transaction. */
    @Transactional
    public MiniTaskGroupResponse createMainTask(CreateMainTaskRequest request) {
        Instant now = Instant.now();

        MainTask mainTask = new MainTask();
        mainTask.setUser(userService.fetchAuthenticatedUser());
        mainTask.setName(request.name().trim());
        mainTask.setDescription(request.description().trim());
        mainTask.setDeadlineDays(request.deadlineDays());
        mainTask.setEffort(request.effort() == null ? Effort.DEFAULT : request.effort());
        // The app sends the color it already shows: a palette one or a custom one (the DTO checks #rrggbb).
        mainTask.setColor(request.color() != null
                ? request.color().toLowerCase(java.util.Locale.ROOT)
                : ColorPalette.pickRandomColor());
        mainTask.setCreatedAt(now);
        mainTaskRepository.save(mainTask);

        List<MiniTask> miniTasks = new ArrayList<>();
        for (int index = 0; index < request.miniTasks().size(); index++) {
            MiniTask miniTask = new MiniTask();
            miniTask.setMainTask(mainTask);
            miniTask.setText(request.miniTasks().get(index).text().trim());
            miniTask.setPosition(index + 1);
            miniTask.setCreatedAt(now);
            miniTasks.add(miniTask);
        }
        miniTaskRepository.saveAll(miniTasks);
        miniTaskEventRecorder.recordAll(miniTasks, MiniTaskEventType.CREATED, now);

        return new MiniTaskGroupResponse(
                MainTaskSummary.from(mainTask),
                miniTasks.stream().map(MiniTaskSummary::from).toList());
    }

    /** A new step at the end of the MainTask, not done. In the task bank, or on a day when scheduledDate is set. */
    @Transactional
    public MiniTaskSummary createMiniTask(UUID mainTaskId, CreateMiniTaskRequest request) {
        MainTask mainTask = fetchOwnMainTask(mainTaskId);

        MiniTask miniTask = new MiniTask();
        miniTask.setMainTask(mainTask);
        miniTask.setText(request.text().trim());
        miniTask.setPosition(miniTaskRepository.findMaxPosition(mainTask) + 1);
        applySchedule(miniTask, request.scheduledDate(), parseTime(request.scheduledTime()));
        Instant now = Instant.now();
        miniTask.setCreatedAt(now);
        miniTaskRepository.save(miniTask);
        // "Copiar para" a day: the step is born on it, so CREATED already carries the day.
        miniTaskEventRecorder.record(miniTask, MiniTaskEventType.CREATED, now);
        return MiniTaskSummary.from(miniTask);
    }

    /** "Editar tarefa": changes only the fields in the body (see UpdateMainTaskRequest). */
    @Transactional
    public MainTaskSummary updateMainTask(UUID mainTaskId, UpdateMainTaskRequest request) {
        MainTask mainTask = fetchOwnMainTask(mainTaskId);
        if (request.getName() != null) mainTask.setName(request.getName().trim());
        if (request.getDescription() != null) mainTask.setDescription(request.getDescription().trim());
        if (request.hasDeadlineDays()) mainTask.setDeadlineDays(request.getDeadlineDays());
        if (request.getEffort() != null) mainTask.setEffort(request.getEffort());
        return MainTaskSummary.from(mainTask);
    }

    /**
     * Edits the text, checks as done, starts, schedules or moves back to the bank. Changes only the fields in the
     * body (see UpdateMiniTaskRequest).
     */
    @Transactional
    public MiniTaskSummary updateMiniTask(UUID miniTaskId, UpdateMiniTaskRequest request) {
        MiniTask miniTask = fetchOwnMiniTask(miniTaskId);
        Instant now = Instant.now();
        LocalDate dayBefore = miniTask.getScheduledDate();
        boolean doneBefore = miniTask.isDone();
        if (request.getText() != null) miniTask.setText(request.getText().trim());
        if (request.getDone() != null && request.getDone() != miniTask.isDone()) {
            miniTask.setDone(request.getDone());
            miniTask.setDoneAt(request.getDone() ? now : null);
        }
        if (request.getInProgress() != null) miniTask.setInProgress(request.getInProgress());

        LocalDate date = request.hasScheduledDate() ? request.getScheduledDate() : miniTask.getScheduledDate();
        LocalTime time = request.hasScheduledTime() ? parseTime(request.getScheduledTime()) : miniTask.getScheduledTime();
        // Back to the bank without a time in the body: the old time goes too.
        if (date == null && !request.hasScheduledTime()) time = null;
        applySchedule(miniTask, date, time);
        recordWhereItWent(miniTask, dayBefore, doneBefore, now);
        return MiniTaskSummary.from(miniTask);
    }

    /**
     * Bank history: one event when the step was checked or unchecked, or moved to another day or back to the bank.
     * Only the time, the text or "in progress" changing writes nothing (it stays where it was). The event keeps the
     * final state, so one request that moves and checks at once is still told right.
     */
    private void recordWhereItWent(MiniTask miniTask, LocalDate dayBefore, boolean doneBefore, Instant now) {
        if (miniTask.isDone() != doneBefore) {
            miniTaskEventRecorder.record(miniTask,
                    miniTask.isDone() ? MiniTaskEventType.DONE : MiniTaskEventType.UNDONE, now);
        } else if (!Objects.equals(dayBefore, miniTask.getScheduledDate())) {
            miniTaskEventRecorder.record(miniTask,
                    miniTask.getScheduledDate() == null ? MiniTaskEventType.UNSCHEDULED : MiniTaskEventType.SCHEDULED,
                    now);
        }
    }

    /**
     * Soft delete. A MainTask needs at least 1 step: deleting its last step deletes the MainTask too. The attachments
     * of a step not done go with it; those of a done step stay (StepAttachmentService shows them as archived).
     */
    @Transactional
    public void deleteMiniTask(UUID miniTaskId) {
        MiniTask miniTask = fetchOwnMiniTask(miniTaskId);
        MainTask mainTask = miniTask.getMainTask();
        boolean isLastStep = miniTaskRepository.countByMainTask(mainTask) == 1;
        Instant now = Instant.now();
        if (!miniTask.isDone()) stepAttachmentRepository.deleteAllOfMiniTask(miniTask, now);
        miniTask.setDeletedAt(now);
        miniTaskEventRecorder.record(miniTask, MiniTaskEventType.DELETED, now);
        if (isLastStep) mainTask.setDeletedAt(now);
    }

    /**
     * "Excluir tarefa": the MainTask and all its steps, soft deleted in one transaction and at the same time, so it is
     * all or nothing (also the steps the client did not know about, e.g. created on another device). Same rule as
     * deleting a step: the attachments of steps not done go with them; those of done steps stay (archived).
     */
    @Transactional
    public void deleteMainTask(UUID mainTaskId) {
        MainTask mainTask = fetchOwnMainTask(mainTaskId);
        Instant now = Instant.now();
        stepAttachmentRepository.deleteAllOfStepsNotDone(mainTask, now);
        // Before the steps are deleted: the events read their state as it is.
        miniTaskEventRecorder.recordDeletedOfMainTask(mainTask, now);
        miniTaskRepository.deleteAllOfMainTask(mainTask, now);
        mainTask.setDeletedAt(now);
    }

    private MainTask fetchOwnMainTask(UUID mainTaskId) {
        return mainTaskRepository.findByIdAndUser(mainTaskId, userService.fetchAuthenticatedUser())
                .orElseThrow(() -> new NotFoundException("Tarefa não encontrada."));
    }

    private MiniTask fetchOwnMiniTask(UUID miniTaskId) {
        return miniTaskRepository.findByIdAndUser(miniTaskId, userService.fetchAuthenticatedUser())
                .orElseThrow(() -> new NotFoundException("Passo não encontrado."));
    }

    private static LocalTime parseTime(String time) {
        return time == null ? null : LocalTime.parse(time);
    }

    /** A time needs a day. */
    private static void applySchedule(MiniTask miniTask, LocalDate date, LocalTime time) {
        if (date == null && time != null) {
            throw new BusinessException("scheduledTime", "Escolha o dia antes da hora.");
        }
        miniTask.setScheduledDate(date);
        miniTask.setScheduledTime(time);
    }
}
