import type { MainTask } from './mainTask'
import type { MiniTask } from './miniTask'

/** The done steps of one MainTask in one week. */
export interface CompletedGroup {
  mainTask: MainTask
  /** Newest done first. */
  steps: MiniTask[]
}

/** One week of done steps (weeks start on Monday). */
export interface CompletedWeek {
  /** Monday of the week, `YYYY-MM-DD`. */
  start: string
  /** "Esta semana", "Semana passada" or "17 a 23/11". */
  label: string
  count: number
  /** By MainTask, the one with the newest done step first. */
  groups: CompletedGroup[]
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Monday 00:00 of the week of `date`, in local time. */
export function weekStartOf(date: Date): Date {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const daysSinceMonday = (start.getDay() + 6) % 7
  start.setDate(start.getDate() - daysSinceMonday)
  return start
}

function weekLabel(start: Date, now: Date): string {
  const thisWeek = weekStartOf(now)
  const lastWeek = new Date(thisWeek)
  lastWeek.setDate(lastWeek.getDate() - 7)
  if (dayKey(start) === dayKey(thisWeek)) return 'Esta semana'
  if (dayKey(start) === dayKey(lastWeek)) return 'Semana passada'
  return rangeText(start, now)
}

/** "17 a 23/11", "28/10 a 03/11", or with the year when the week ends in another year than `now`. */
function rangeText(start: Date, now: Date): string {
  const end = new Date(start)
  end.setDate(end.getDate() + 6)
  const year = end.getFullYear() !== now.getFullYear() ? `/${end.getFullYear()}` : ''
  const startText = start.getMonth() === end.getMonth() ? pad(start.getDate()) : `${pad(start.getDate())}/${pad(start.getMonth() + 1)}`
  return `${startText} a ${pad(end.getDate())}/${pad(end.getMonth() + 1)}${year}`
}

/** When a step counts as done: its `doneAt`, or when it was made (old data without `doneAt`). */
export function doneTime(miniTask: MiniTask): string {
  return miniTask.doneAt ?? miniTask.createdAt
}

/** The done steps, by week (newest week first) and, inside each week, by MainTask. */
export function completedByWeek(
  miniTasks: MiniTask[],
  getMainTask: (id: string) => MainTask | undefined,
  now = new Date(),
): CompletedWeek[] {
  const weeks = new Map<string, { start: Date; byTask: Map<string, CompletedGroup> }>()
  const done = miniTasks.filter((miniTask) => miniTask.done).sort((a, b) => doneTime(b).localeCompare(doneTime(a)))
  for (const miniTask of done) {
    const mainTask = getMainTask(miniTask.mainTaskId)
    if (!mainTask) continue
    const start = weekStartOf(new Date(doneTime(miniTask)))
    const key = dayKey(start)
    const week = weeks.get(key) ?? { start, byTask: new Map<string, CompletedGroup>() }
    weeks.set(key, week)
    const group = week.byTask.get(mainTask.id) ?? { mainTask, steps: [] }
    week.byTask.set(mainTask.id, group)
    group.steps.push(miniTask)
  }
  return [...weeks.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([key, week]) => {
      const groups = [...week.byTask.values()]
      return {
        start: key,
        label: weekLabel(week.start, now),
        count: groups.reduce((total, group) => total + group.steps.length, 0),
        groups,
      }
    })
}

/** `YYYY-MM-DD` of the Monday of the week of `date`. */
export function weekKeyOf(date: Date): string {
  return dayKey(weekStartOf(date))
}

function fromKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/** The Monday `delta` weeks after (or before, when negative) the week that starts on `weekKey`. */
export function shiftWeek(weekKey: string, delta: number): string {
  const date = fromKey(weekKey)
  date.setDate(date.getDate() + delta * 7)
  return dayKey(date)
}

/** The name of a week, as in the list: "Esta semana", "Semana passada" or "17 a 23/11". */
export function weekLabelOf(weekKey: string, now = new Date()): string {
  return weekLabel(fromKey(weekKey), now)
}

/** "23 a 29/11" for any week, also the current one (shown under "Esta semana"). */
export function weekRangeOf(weekKey: string, now = new Date()): string {
  return rangeText(fromKey(weekKey), now)
}

/** The days on which some step was done, as `YYYY-MM-DD`. */
export function completedDayKeys(miniTasks: MiniTask[]): Set<string> {
  return new Set(miniTasks.filter((miniTask) => miniTask.done).map((miniTask) => dayKey(new Date(doneTime(miniTask)))))
}

export interface CalendarDay {
  key: string
  day: number
  /** False for the days of the months before and after, shown to fill the weeks. */
  inMonth: boolean
}

/** The weeks of a month (Monday first), each with 7 days; days of the next and previous months fill the edges. */
export function monthGrid(year: number, month: number): CalendarDay[][] {
  const first = new Date(year, month, 1)
  const start = weekStartOf(first)
  const weeks: CalendarDay[][] = []
  const cursor = new Date(start)
  do {
    const week: CalendarDay[] = []
    for (let index = 0; index < 7; index += 1) {
      week.push({ key: dayKey(cursor), day: cursor.getDate(), inMonth: cursor.getMonth() === month })
      cursor.setDate(cursor.getDate() + 1)
    }
    weeks.push(week)
  } while (cursor.getMonth() === month && cursor.getFullYear() === year)
  return weeks
}
