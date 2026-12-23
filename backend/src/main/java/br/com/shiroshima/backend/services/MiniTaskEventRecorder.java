package br.com.shiroshima.backend.services;

import java.time.Instant;
import java.util.Collection;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import br.com.shiroshima.backend.models.MainTask;
import br.com.shiroshima.backend.models.MiniTask;
import br.com.shiroshima.backend.models.MiniTaskEvent;
import br.com.shiroshima.backend.models.MiniTaskEventType;
import br.com.shiroshima.backend.repositories.MiniTaskEventRepository;
import lombok.RequiredArgsConstructor;

/**
 * Writes the bank history: one event per change in where a step is, with the step's state after it. Runs inside the
 * caller's transaction (TaskService), so a change and its event are saved together or not at all.
 */
@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
public class MiniTaskEventRecorder {

    private final MiniTaskEventRepository miniTaskEventRepository;

    /** The step must already be saved and changed: the event copies its day, done and deleted. */
    public void record(MiniTask miniTask, MiniTaskEventType type, Instant now) {
        miniTaskEventRepository.save(eventOf(miniTask, type, now));
    }

    public void recordAll(Collection<MiniTask> miniTasks, MiniTaskEventType type, Instant now) {
        miniTaskEventRepository.saveAll(miniTasks.stream().map(miniTask -> eventOf(miniTask, type, now)).toList());
    }

    /** "Excluir tarefa": call before its steps are deleted. Covers steps the client did not know about. */
    public void recordDeletedOfMainTask(MainTask mainTask, Instant now) {
        miniTaskEventRepository.insertDeletedOfMainTask(mainTask.getId(), mainTask.getUser().getId(), now);
    }

    private static MiniTaskEvent eventOf(MiniTask miniTask, MiniTaskEventType type, Instant now) {
        MiniTaskEvent event = new MiniTaskEvent();
        event.setMiniTask(miniTask);
        event.setUser(miniTask.getMainTask().getUser());
        event.setType(type);
        event.setScheduledDate(miniTask.getScheduledDate());
        event.setDone(miniTask.isDone());
        event.setDeleted(miniTask.getDeletedAt() != null);
        event.setOccurredAt(now);
        event.setInferred(false);
        return event;
    }
}
