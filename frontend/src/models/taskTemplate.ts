import { MAX_DEADLINE_DAYS, MIN_DEADLINE_DAYS, type Effort, type MainTask } from './mainTask'
import type { MiniTask } from './miniTask'

/** A MainTask saved to be used again: it fills the "Nova tarefa" form. */
export interface TaskTemplate {
  id: string
  name: string
  description: string
  steps: string[]
  effort: Effort
  deadlineDays?: number
  createdAt: string
}

/** What saves a template: the API gives it an id and a creation date. */
export type TemplateInput = Omit<TaskTemplate, 'id' | 'createdAt'>

/** What the form has, as a template. Returns null when there is no name or no step. */
export function templateFrom(fields: {
  name: string
  description: string
  steps: string[]
  effort: Effort
  deadlineDays: string
}): TemplateInput | null {
  const name = fields.name.trim()
  const steps = fields.steps.map((step) => step.trim()).filter((step) => step !== '')
  if (name === '' || steps.length === 0) return null
  const parsed = Number(fields.deadlineDays.trim())
  const deadlineDays =
    fields.deadlineDays.trim() !== '' && Number.isInteger(parsed) && parsed >= MIN_DEADLINE_DAYS && parsed <= MAX_DEADLINE_DAYS
      ? parsed
      : undefined
  return { name, description: fields.description.trim(), steps, effort: fields.effort, deadlineDays }
}

/** A template from an existing MainTask: its fields and all its steps, in order (done or not). */
export function templateFromMainTask(mainTask: MainTask, miniTasks: MiniTask[]): TemplateInput {
  return {
    name: mainTask.name,
    description: mainTask.description,
    steps: miniTasks
      .filter((miniTask) => miniTask.mainTaskId === mainTask.id)
      .sort((a, b) => a.position - b.position)
      .map((miniTask) => miniTask.text),
    effort: mainTask.effort,
    deadlineDays: mainTask.deadlineDays,
  }
}
