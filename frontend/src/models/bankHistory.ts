import { getDeadline, type MainTask } from './mainTask'
import type { MiniTask } from './miniTask'

// B8: what was in the task bank at the end of a past day. The backend answers it from the step events
// (`GET /bank-history`); here are only the rules of the screen. Days before the history started (`exactSince`) are
// guessed: the backend did not see if a step was planned for a day then.

/** One task as it was on the day: its steps in the bank, and its deadline compared with that day. */
export interface BankDayGroup {
  mainTask: MainTask
  steps: MiniTask[]
  deadline?: Date
  /** The deadline day was before the chosen day: the task was already late then. */
  overdue: boolean
}

function dayKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** The last moment of `day` (`YYYY-MM-DD`) in this device's time zone. */
export function endOfDay(day: string): Date {
  return new Date(`${day}T23:59:59.999`)
}

/** True when the whole day was recorded: the history started before the day began (or was exact all along). */
export function isExactDay(day: string, exactSince: string | undefined): boolean {
  return exactSince === undefined || new Date(`${day}T00:00:00`) >= new Date(exactSince)
}

/**
 * The bank of `day` by task (oldest task first, steps in order), from what the backend says was in it. With
 * `hideOverdue`, tasks whose deadline day was before `day` are left out (the spec: "retiram tarefas fora do prazo").
 */
export function bankDayGroups(
  mainTasks: MainTask[],
  miniTasks: MiniTask[],
  day: string,
  hideOverdue = false,
): BankDayGroup[] {
  return [...mainTasks]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((mainTask) => {
      const deadline = getDeadline(mainTask)
      return {
        mainTask,
        deadline,
        overdue: deadline !== undefined && dayKey(deadline) < day,
        steps: miniTasks
          .filter((miniTask) => miniTask.mainTaskId === mainTask.id)
          .sort((a, b) => a.position - b.position),
      }
    })
    .filter((group) => group.steps.length > 0 && !(hideOverdue && group.overdue))
}

/** Name of the exported file of a past day: `tarefinhas-banco-<yyyy-mm-dd>-historico.txt`. */
export function bankDayFileName(day: string): string {
  return `tarefinhas-banco-${day}-historico.txt`
}
