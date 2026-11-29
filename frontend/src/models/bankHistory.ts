import { getDeadline, type MainTask } from './mainTask'
import type { MiniTask } from './miniTask'

// B8: what was in the task bank on a past day. The app keeps no history of when a step was planned or sent back,
// so this is an approximation: a step "was in the bank" at the end of day D when it already existed and was not
// done yet. It does not know if the step was planned for a day then, and it does not see deleted steps. The exact
// answer needs the backend to keep a history (see CLAUDE.md, "Pendências").

/** One task as it was on the day: its steps not done yet, and its deadline compared with that day. */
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

/** True when the step existed at the end of `day` and was not done by then. */
export function wasInBankOn(miniTask: MiniTask, day: string): boolean {
  if (dayKey(new Date(miniTask.createdAt)) > day) return false
  if (!miniTask.done) return true
  return miniTask.doneAt !== undefined && dayKey(new Date(miniTask.doneAt)) > day
}

/**
 * The bank at the end of `day` (`YYYY-MM-DD`), by task (oldest task first, steps in order). With `hideOverdue`,
 * tasks whose deadline day was before `day` are left out (the spec: "retiram tarefas fora do prazo").
 */
export function bankOnDay(
  mainTasks: MainTask[],
  miniTasks: MiniTask[],
  day: string,
  hideOverdue = false,
): BankDayGroup[] {
  return [...mainTasks]
    .filter((mainTask) => dayKey(new Date(mainTask.createdAt)) <= day)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((mainTask) => {
      const deadline = getDeadline(mainTask)
      return {
        mainTask,
        deadline,
        overdue: deadline !== undefined && dayKey(deadline) < day,
        steps: miniTasks
          .filter((miniTask) => miniTask.mainTaskId === mainTask.id && wasInBankOn(miniTask, day))
          .sort((a, b) => a.position - b.position),
      }
    })
    .filter((group) => group.steps.length > 0 && !(hideOverdue && group.overdue))
}

/** Name of the exported file of a past day: `tarefinhas-banco-<yyyy-mm-dd>-historico.txt`. */
export function bankDayFileName(day: string): string {
  return `tarefinhas-banco-${day}-historico.txt`
}
