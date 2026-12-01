import { format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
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

function dayKey(date: Date): string {
  return format(date, 'yyyy-MM-dd')
}

/**
 * What is in "Em foco", as text: the steps planned for today or later and not done, by day (the earliest first),
 * the ones without a time first and then by time, each with its task. Empty string when nothing is planned.
 */
export function focusAsText(mainTasks: MainTask[], miniTasks: MiniTask[], now = new Date()): string {
  const today = dayKey(now)
  const names = new Map(mainTasks.map((mainTask) => [mainTask.id, mainTask.name]))
  const planned = miniTasks
    .filter((miniTask) => miniTask.scheduledDate !== undefined && miniTask.scheduledDate >= today && !miniTask.done)
    .filter((miniTask) => names.has(miniTask.mainTaskId))
    .sort(
      (a, b) =>
        a.scheduledDate!.localeCompare(b.scheduledDate!) ||
        (a.scheduledTime ?? '').localeCompare(b.scheduledTime ?? '') ||
        a.position - b.position,
    )
  if (planned.length === 0) return ''
  const blocks: string[] = []
  let current = ''
  let lines: string[] = []
  for (const miniTask of planned) {
    if (miniTask.scheduledDate !== current) {
      if (lines.length > 0) blocks.push(lines.join('\n'))
      current = miniTask.scheduledDate!
      const date = parseISO(current)
      const weekday = format(date, 'EEEE', { locale: ptBR })
      lines = [`## ${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${day(date)}${current === today ? ' (hoje)' : ''}`]
    }
    const when = miniTask.scheduledTime ?? 'Sem hora'
    lines.push(`- ${when} · ${miniTask.text} (tarefa: ${names.get(miniTask.mainTaskId)})`)
  }
  blocks.push(lines.join('\n'))
  const count = planned.length
  const title = `# Em foco: ${count} ${count === 1 ? 'passo planejado' : 'passos planejados'}, de hoje em diante`
  return [title, ...blocks].join('\n\n')
}

/**
 * The task bank as plain text (the "Exportar" .txt file, which can also be pasted into an AI chat): each MainTask
 * with steps in the bank (not done), with description, effort, deadline and the steps in order; then what is
 * planned in "Em foco" (`focusAsText`), by day. Done steps are left out.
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
  const bank = groupsAsText(`Meu banco de tarefas (Tarefinhas), em ${day(now)}`, groups, now)
  const focus = focusAsText(mainTasks, miniTasks, now)
  return focus === '' ? bank : `${bank}\n\n${focus}`
}

/** Name of the exported file: `tarefinhas-banco-<yyyy-mm-dd>.txt`. */
export function bankFileName(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `tarefinhas-banco-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.txt`
}
