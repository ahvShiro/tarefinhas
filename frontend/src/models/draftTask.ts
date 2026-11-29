import { DEFAULT_EFFORT, type MainTask } from './mainTask'
import type { MiniTask } from './miniTask'

/** The task being written in the side panel: shown in the bank while it takes shape. */
export interface DraftTask {
  color: string
  name: string
  /** The steps of the form (the id keeps each bubble stable while the person types or reorders). */
  steps: { id: string; text: string }[]
}

/** Id of the draft MainTask. Its node is `main:draft`; it never reaches the API. */
export const DRAFT_ID = 'draft'
const STEP_PREFIX = 'draft-step:'

export function isDraftMiniTaskId(id: string): boolean {
  return id.startsWith(STEP_PREFIX)
}

/**
 * The draft as a MainTask and miniTasks, so the bank graph draws it like the others. Only steps with text show:
 * a bubble appears when the person starts writing it. Without a name, the card says "Nova tarefa".
 */
export function draftAsTasks(draft: DraftTask, now = new Date().toISOString()): { mainTask: MainTask; miniTasks: MiniTask[] } {
  const mainTask: MainTask = {
    id: DRAFT_ID,
    name: draft.name.trim() || 'Nova tarefa',
    description: '',
    effort: DEFAULT_EFFORT,
    color: draft.color,
    createdAt: now,
  }
  const miniTasks = draft.steps
    .filter((step) => step.text.trim() !== '')
    .map(
      (step, index): MiniTask => ({
        id: `${STEP_PREFIX}${step.id}`,
        mainTaskId: DRAFT_ID,
        text: step.text.trim(),
        position: index + 1,
        done: false,
        inProgress: false,
        createdAt: now,
      }),
    )
  return { mainTask, miniTasks }
}
