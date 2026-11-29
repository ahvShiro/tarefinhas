import { PALETTE } from '../colors'
import { DEFAULT_FOCUS_DAYS, MAX_FOCUS_DAYS, MIN_FOCUS_DAYS } from '../focus'
import { createAccountStore } from './accountStore'

/** Small choices of each person, kept in this browser until the API has preferences. */
export interface Preferences {
  /** True after "Não perguntar de novo" on the photo suggestion (the profile can turn it back on). */
  photoPromptOff: boolean
  /** How many tasks the person wants to pick for each day ("Meta do dia"), or null for no goal. */
  dailyGoal: number | null
  /** How many days "Em foco" shows when the overview opens (1 to 7). */
  focusDays: number
  /** The hour the day starts in "Em foco" (0 to 12). The hours before it fold into one row. */
  dayStartHour: number
  /** Color of the cover strip of the profile card, one of the task palette; null for the app's own color. */
  coverColor: string | null
}

export const MIN_DAILY_GOAL = 1
export const MAX_DAILY_GOAL = 20
export const DEFAULT_DAY_START_HOUR = 6
export const MAX_DAY_START_HOUR = 12

const DEFAULTS: Preferences = {
  photoPromptOff: false,
  dailyGoal: null,
  focusDays: DEFAULT_FOCUS_DAYS,
  dayStartHour: DEFAULT_DAY_START_HOUR,
  coverColor: null,
}

function wholeIn(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
}

function parsePreferences(data: unknown): Preferences {
  if (typeof data !== 'object' || data === null) return DEFAULTS
  const { photoPromptOff, dailyGoal, focusDays, dayStartHour, coverColor } = data as Record<string, unknown>
  return {
    photoPromptOff: photoPromptOff === true,
    dailyGoal: wholeIn(dailyGoal, MIN_DAILY_GOAL, MAX_DAILY_GOAL) ? dailyGoal : null,
    focusDays: wholeIn(focusDays, MIN_FOCUS_DAYS, MAX_FOCUS_DAYS) ? focusDays : DEFAULT_FOCUS_DAYS,
    dayStartHour: wholeIn(dayStartHour, 0, MAX_DAY_START_HOUR) ? dayStartHour : DEFAULT_DAY_START_HOUR,
    coverColor: typeof coverColor === 'string' && (PALETTE as readonly string[]).includes(coverColor) ? coverColor : null,
  }
}

export const preferenceStore = createAccountStore<Preferences>('tarefinhas.preferences.', parsePreferences, DEFAULTS)
