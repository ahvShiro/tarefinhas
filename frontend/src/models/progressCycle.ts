import { doneTime, weekKeyOf, weekStartOf } from './completed'
import { getDeadline, type MainTask } from './mainTask'
import type { MiniTask } from './miniTask'

/**
 * The cycles of "Progresso": one cycle is a month, made of the weeks whose Monday falls in it (4 or 5 weeks, so a
 * week that starts in a month and ends in the next stays in the first). Everything comes from the date each step was
 * done: closing a cycle is only grouping by date, nothing is copied. The months before the current one are the
 * "Memórias".
 */

const MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]
const SHORT_MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

const pad = (value: number) => String(value).padStart(2, '0')

export function dayKeyOf(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

/** `YYYY-MM` of the cycle a date belongs to: the month of the Monday of its week. */
export function cycleKeyOf(date: Date): string {
  const monday = weekStartOf(date)
  return `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}`
}

function parseCycleKey(key: string): { year: number; month: number } {
  const [year, month] = key.split('-').map(Number)
  return { year, month: month - 1 }
}

/** "Novembro de 2026". */
export function cycleLabelOf(key: string): string {
  const { year, month } = parseCycleKey(key)
  return `${MONTHS[month]} de ${year}`
}

/** "Nov 2026", short, for the memory bubbles. */
export function cycleShortLabelOf(key: string): string {
  const { year, month } = parseCycleKey(key)
  return `${MONTHS[month].slice(0, 3)} ${year}`
}

/** The cycle `delta` months after (or before) `key`. */
export function shiftCycle(key: string, delta: number): string {
  const { year, month } = parseCycleKey(key)
  const date = new Date(year, month + delta, 1)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
}

/** "17–23 nov", or "29 set–5 out" when the week crosses a month. */
export function weekShortRange(start: Date): string {
  const end = addDays(start, 6)
  if (start.getMonth() === end.getMonth()) return `${start.getDate()}–${end.getDate()} ${SHORT_MONTHS[end.getMonth()]}`
  return `${start.getDate()} ${SHORT_MONTHS[start.getMonth()]}–${end.getDate()} ${SHORT_MONTHS[end.getMonth()]}`
}

export interface CycleDay {
  key: string
  date: Date
  /** Steps done on that day. */
  done: number
  /** After today: not lived yet. */
  future: boolean
  today: boolean
}

export interface TaskShare {
  mainTask: MainTask
  count: number
}

export interface CycleWeek {
  /** `YYYY-MM-DD` of its Monday. */
  key: string
  start: Date
  /** "17–23 nov". */
  label: string
  days: CycleDay[]
  /** Steps done in the week, oldest first. */
  steps: MiniTask[]
  /** The tasks worked on, most steps first. Their colors (the first 3) make the bubble. */
  tasks: TaskShare[]
  /** Done steps whose task has a deadline, and how many were done by the deadline day. */
  onTime: { done: number; total: number }
  /** Days with some step done. */
  activeDays: number
  current: boolean
  future: boolean
}

export interface Cycle {
  key: string
  label: string
  weeks: CycleWeek[]
  /** Every day of its weeks, in order (28 or 35). */
  days: CycleDay[]
  total: number
  tasks: TaskShare[]
  onTime: { done: number; total: number }
  activeDays: number
  /** The cycle of today: still open. */
  current: boolean
}

/** The Mondays of a month: the weeks of its cycle. */
function mondaysOf(key: string): Date[] {
  const { year, month } = parseCycleKey(key)
  const first = new Date(year, month, 1)
  const offset = (8 - first.getDay()) % 7
  const mondays: Date[] = []
  for (let date = new Date(year, month, 1 + offset); date.getMonth() === month; date = addDays(date, 7)) {
    mondays.push(date)
  }
  return mondays
}

function sharesOf(steps: MiniTask[], getMainTask: (id: string) => MainTask | undefined): TaskShare[] {
  const counts = new Map<string, TaskShare>()
  for (const step of steps) {
    const mainTask = getMainTask(step.mainTaskId)
    if (!mainTask) continue
    const share = counts.get(mainTask.id) ?? { mainTask, count: 0 }
    share.count += 1
    counts.set(mainTask.id, share)
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.mainTask.createdAt.localeCompare(b.mainTask.createdAt))
}

function onTimeOf(steps: MiniTask[], getMainTask: (id: string) => MainTask | undefined) {
  let done = 0
  let total = 0
  for (const step of steps) {
    const mainTask = getMainTask(step.mainTaskId)
    const deadline = mainTask ? getDeadline(mainTask) : undefined
    if (!deadline) continue
    total += 1
    if (dayKeyOf(new Date(doneTime(step))) <= dayKeyOf(deadline)) done += 1
  }
  return { done, total }
}

/** One month cycle, with its weeks and days, from the done steps. */
export function cycleOf(
  key: string,
  miniTasks: MiniTask[],
  getMainTask: (id: string) => MainTask | undefined,
  now = new Date(),
): Cycle {
  const today = dayKeyOf(now)
  const currentWeek = weekKeyOf(now)
  const byDay = new Map<string, MiniTask[]>()
  for (const step of miniTasks) {
    if (!step.done || !getMainTask(step.mainTaskId)) continue
    const day = dayKeyOf(new Date(doneTime(step)))
    const list = byDay.get(day) ?? []
    list.push(step)
    byDay.set(day, list)
  }

  const weeks = mondaysOf(key).map((start): CycleWeek => {
    const weekKey = dayKeyOf(start)
    const days: CycleDay[] = []
    const steps: MiniTask[] = []
    for (let index = 0; index < 7; index++) {
      const date = addDays(start, index)
      const dayKey = dayKeyOf(date)
      const done = byDay.get(dayKey) ?? []
      steps.push(...done)
      days.push({ key: dayKey, date, done: done.length, future: dayKey > today, today: dayKey === today })
    }
    steps.sort((a, b) => doneTime(a).localeCompare(doneTime(b)))
    return {
      key: weekKey,
      start,
      label: weekShortRange(start),
      days,
      steps,
      tasks: sharesOf(steps, getMainTask),
      onTime: onTimeOf(steps, getMainTask),
      activeDays: days.filter((day) => day.done > 0).length,
      current: weekKey === currentWeek,
      future: weekKey > currentWeek,
    }
  })

  const steps = weeks.flatMap((week) => week.steps)
  return {
    key,
    label: cycleLabelOf(key),
    weeks,
    days: weeks.flatMap((week) => week.days),
    total: steps.length,
    tasks: sharesOf(steps, getMainTask),
    onTime: onTimeOf(steps, getMainTask),
    activeDays: weeks.reduce((sum, week) => sum + week.activeDays, 0),
    current: key === cycleKeyOf(now),
  }
}

/** The closed cycles with some step done, newest first: the "Memórias". */
export function memoryKeys(miniTasks: MiniTask[], getMainTask: (id: string) => MainTask | undefined, now = new Date()): string[] {
  const current = cycleKeyOf(now)
  const keys = new Set<string>()
  for (const step of miniTasks) {
    if (!step.done || !getMainTask(step.mainTaskId)) continue
    const key = cycleKeyOf(new Date(doneTime(step)))
    if (key < current) keys.add(key)
  }
  return [...keys].sort((a, b) => b.localeCompare(a))
}

/** The 3 colors of a bubble: the colors of the tasks with most steps; fewer tasks repeat the first. */
export function bubbleColorsOf(tasks: TaskShare[]): [string, string, string] | null {
  if (tasks.length === 0) return null
  const colors = tasks.slice(0, 3).map((share) => share.mainTask.color)
  return [colors[0], colors[1] ?? colors[0], colors[2] ?? colors[1] ?? colors[0]]
}

/** "Estudar inglês · 12 passos", the line under the week label. */
export function weekSummaryOf(week: CycleWeek): string {
  if (week.steps.length === 0) return week.future ? 'Ainda vem' : 'Nenhum passo'
  const top = week.tasks[0]
  const steps = `${week.steps.length} ${week.steps.length === 1 ? 'passo' : 'passos'}`
  return week.tasks.length === 1 ? `${top.mainTask.name} · ${steps}` : `${steps} · mais em ${top.mainTask.name}`
}
