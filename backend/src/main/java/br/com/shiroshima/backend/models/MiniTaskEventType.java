package br.com.shiroshima.backend.models;

/** What changed in a step, for the bank history. Each event also keeps where the step was left (MiniTaskEvent). */
public enum MiniTaskEventType {
    CREATED,
    /** Planned for a day (a new one, or another day). */
    SCHEDULED,
    /** Back to the task bank. */
    UNSCHEDULED,
    DONE,
    UNDONE,
    DELETED,
    /**
     * Written once, when the history started, for the steps that existed then: their state at that moment. Before it,
     * the history of those steps is only guessed from createdAt, doneAt and deletedAt (events marked inferred).
     */
    BASELINE
}
