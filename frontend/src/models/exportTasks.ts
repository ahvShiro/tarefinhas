import { EFFORT_LABELS, getDeadline, type MainTask } from './mainTask'
import { isInTaskBank, type MiniTask } from './miniTask'

function day(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`
}

/** Tasks to export: each MainTask with the steps to list, in order. */
export interface ExportGroup {
  mainTask: MainTask
  steps: MiniTask[]
}

/**
 * The text of an export: a first line (`title` + counts) and one block per task, with description, effort,
 * deadline (marked "vencido" when it is before `reference`) and the steps in order. Plain text, to read or to
 * paste into an AI chat.
 */
export function groupsAsText(title: string, groups: ExportGroup[], reference: Date): string {
  if (groups.length === 0) return `${title}: está vazio.`
  const blocks = groups.map(({ mainTask, steps }) => {
    const deadline = getDeadline(mainTask)
    const lines = [`## ${mainTask.name}`]
    if (mainTask.description.trim() !== '') lines.push(`Descrição: ${mainTask.description.trim()}`)
    lines.push(
      `Esforço: ${EFFORT_LABELS[mainTask.effort].toLowerCase()}` +
        (deadline ? ` · Prazo: ${day(deadline)}${deadline < reference ? ' (vencido)' : ''}` : ' · Sem prazo'),
    )
    lines.push('Passos que faltam:')
    steps.forEach((step, index) => lines.push(`${index + 1}. ${step.text}`))
    return lines.join('\n')
  })
  const stepCount = groups.reduce((total, group) => total + group.steps.length, 0)
  return [
    `${title}: ${groups.length} ${groups.length === 1 ? 'tarefa' : 'tarefas'}, ${stepCount} ${stepCount === 1 ? 'passo' : 'passos'} ainda sem dia marcado.`,
    ...blocks,
  ].join('\n\n')
}

/**
 * The task bank as plain text (the "Exportar" .txt file, which can also be pasted into an AI chat): each MainTask
 * with steps in the bank (not done), with description, effort, deadline and the steps in order. Steps already
 * planned or done are left out, as the spec says ("copia as tarefas do banco").
 */
export function bankAsText(mainTasks: MainTask[], miniTasks: MiniTask[], now = new Date()): string {
  const groups = [...mainTasks]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((mainTask) => ({
      mainTask,
      steps: miniTasks
        .filter((miniTask) => miniTask.mainTaskId === mainTask.id && isInTaskBank(miniTask) && !miniTask.done)
        .sort((a, b) => a.position - b.position),
    }))
    .filter((group) => group.steps.length > 0)
  return groupsAsText(`Meu banco de tarefas (Tarefinhas), em ${day(now)}`, groups, now)
}

/** Name of the exported file: `tarefinhas-banco-<yyyy-mm-dd>.txt`. */
export function bankFileName(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `tarefinhas-banco-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.txt`
}
