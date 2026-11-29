import { doneTime, weekStartOf } from './completed'
import { getDeadline, type MainTask } from './mainTask'
import type { MiniTask } from './miniTask'

export interface ProgressStats {
  /** Steps done this week (from Monday) and last week. */
  thisWeek: number
  lastWeek: number
  /** Done steps whose MainTask has a deadline, and how many of them were done by the deadline day. */
  onTime: { done: number; total: number }
  /** Days in a row with some step done, ending today (or yesterday, while nothing is done today yet). */
  streak: number
  /** The longest run of days in a row with some step done. */
  bestStreak: number
  total: number
}

function dayKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

/** The progress of the person, from the done steps (the profile tiles). Days are local calendar days. */
export function progressStats(
  miniTasks: MiniTask[],
  getMainTask: (id: string) => MainTask | undefined,
  now = new Date(),
): ProgressStats {
  const done = miniTasks.filter((miniTask) => miniTask.done)
  const thisWeekStart = weekStartOf(now)
  const lastWeekStart = addDays(thisWeekStart, -7)

  let thisWeek = 0
  let lastWeek = 0
  let onTimeDone = 0
  let onTimeTotal = 0
  const days = new Set<string>()

  for (const miniTask of done) {
    const when = new Date(doneTime(miniTask))
    days.add(dayKey(when))
    if (when >= thisWeekStart) thisWeek += 1
    else if (when >= lastWeekStart) lastWeek += 1

    const mainTask = getMainTask(miniTask.mainTaskId)
    const deadline = mainTask ? getDeadline(mainTask) : undefined
    if (deadline) {
      onTimeTotal += 1
      // On time: done on the deadline day or before (by calendar day, as the deadline warnings count).
      if (dayKey(when) <= dayKey(deadline)) onTimeDone += 1
    }
  }

  // Current run: from today back, or from yesterday when today has nothing yet (the day is not over).
  let streak = 0
  let cursor = days.has(dayKey(now)) ? new Date(now) : addDays(now, -1)
  while (days.has(dayKey(cursor))) {
    streak += 1
    cursor = addDays(cursor, -1)
  }

  // Longest run, over the sorted days.
  let bestStreak = 0
  let run = 0
  let previous: string | null = null
  for (const key of [...days].sort()) {
    const [year, month, day] = key.split('-').map(Number)
    const dayBefore = dayKey(addDays(new Date(year, month - 1, day), -1))
    run = previous === dayBefore ? run + 1 : 1
    bestStreak = Math.max(bestStreak, run)
    previous = key
  }

  return {
    thisWeek,
    lastWeek,
    onTime: { done: onTimeDone, total: onTimeTotal },
    streak,
    bestStreak: Math.max(bestStreak, streak),
    total: done.length,
  }
}
