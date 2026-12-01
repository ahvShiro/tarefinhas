// Theme of "Progresso" (the month spiral and the memories): the spiral, the bubbles and their glass, the day dots,
// the line and the labels. The admin page (/admin, "Progresso", development only) edits it and saves it as the
// project default in src/config/progress-theme.json.
// Only type imports: the dev server validates a theme with this file too.
import type { BalloonHomeGlass, BalloonHomeGlassNumbers, NumberRange } from './balloonTheme.ts'

export const PROGRESS_THEME_VERSION = 1

export interface ProgressSpiral {
  /** Widest the drawing gets on a large screen, in pixels (it shrinks to fit smaller ones). */
  size: number
  /** How many turns the line makes from the middle to the end of the month. */
  turns: number
  /** Distance from the middle where the line starts, in pixels. */
  inner: number
  /** Distance from the middle where the line ends, in pixels. */
  outer: number
  /** Turns the whole spiral, in degrees. */
  rotation: number
  /** 1 goes clockwise, 0 counterclockwise. */
  clockwise: number
}

export interface ProgressBubbles {
  /** Diameter of a week with 1 step, in pixels. */
  minSize: number
  /** Diameter of a full week, in pixels. */
  maxSize: number
  /** Steps that make a full week. More than this stays at the largest size. */
  fullAt: number
  /** How thick the glass looks (3D). */
  thickness: number
  /** Breathing of the bubbles. 0 is still. */
  breath: number
  /** Seconds of one breath. */
  breathSeconds: number
  /** Diameter of a memory (a whole month) with the most steps, in pixels. */
  memorySize: number
}

export interface ProgressDays {
  /** Dot of a day with 1 step, in pixels. */
  minDot: number
  /** Dot of a busy day, in pixels. */
  maxDot: number
  /** Steps that make the largest dot. */
  fullAt: number
  /** Color of the dots (`#rrggbb`). */
  color: string
  /** How visible the days not lived yet are (0 to 1). */
  futureOpacity: number
}

export interface ProgressLine {
  width: number
  color: string
  opacity: number
}

export interface ProgressLabels {
  /** Size of the dates ("17–23 nov"), in pixels. */
  dateSize: number
  /** Size of the line under the date, in pixels. */
  detailSize: number
  /** Room between a bubble and its label, in pixels. */
  gap: number
  /** Color of the dates (`#rrggbb`). */
  dateColor: string
}

export interface ProgressTheme {
  version: typeof PROGRESS_THEME_VERSION
  spiral: ProgressSpiral
  bubbles: ProgressBubbles
  glass: BalloonHomeGlass
  days: ProgressDays
  line: ProgressLine
  labels: ProgressLabels
}

type Numbers<T> = { [K in keyof T as T[K] extends number ? K : never]: T[K] }

export const SPIRAL_RANGES: Record<keyof ProgressSpiral, NumberRange> = {
  size: { min: 480, max: 1600, step: 10 },
  turns: { min: 0.5, max: 4, step: 0.05 },
  inner: { min: 0, max: 240, step: 2 },
  outer: { min: 120, max: 600, step: 5 },
  rotation: { min: -180, max: 180, step: 5 },
  clockwise: { min: 0, max: 1, step: 1 },
}

export const BUBBLE_RANGES: Record<keyof ProgressBubbles, NumberRange> = {
  minSize: { min: 16, max: 160, step: 2 },
  maxSize: { min: 60, max: 320, step: 2 },
  fullAt: { min: 3, max: 80, step: 1 },
  thickness: { min: 0.3, max: 1.5, step: 0.05 },
  breath: { min: 0, max: 0.06, step: 0.002 },
  breathSeconds: { min: 2, max: 14, step: 0.5 },
  memorySize: { min: 60, max: 240, step: 2 },
}

// The same limits as the glass of the balloons in the "Igual à página inicial" style.
export const PROGRESS_GLASS_RANGES: Record<keyof BalloonHomeGlassNumbers, NumberRange> = {
  density: { min: 0, max: 4, step: 0.05 },
  opacity: { min: 0, max: 1, step: 0.01 },
  edgeOpacity: { min: 0, max: 1, step: 0.01 },
  innerGlow: { min: 0, max: 1.5, step: 0.01 },
  saturation: { min: 0.5, max: 2, step: 0.01 },
  rimShine: { min: 0, max: 1.5, step: 0.01 },
  softHighlight: { min: 0, max: 1.5, step: 0.01 },
  sharpness: { min: 0, max: 1, step: 0.01 },
  glint: { min: 0, max: 1.5, step: 0.01 },
  rimLight: { min: 0, max: 1.5, step: 0.01 },
  ripple: { min: 0, max: 2.5, step: 0.05 },
  colorFlow: { min: 0, max: 4, step: 0.05 },
  beamStrength: { min: 0, max: 1.5, step: 0.01 },
  centerBrightness: { min: 0.3, max: 1.6, step: 0.01 },
  rimWidth: { min: 0, max: 1, step: 0.01 },
  rimTint: { min: 0, max: 1, step: 0.01 },
  lightAngle: { min: -180, max: 180, step: 5 },
}

export const DAY_RANGES: Record<keyof Numbers<ProgressDays>, NumberRange> = {
  minDot: { min: 1, max: 10, step: 0.5 },
  maxDot: { min: 2, max: 20, step: 0.5 },
  fullAt: { min: 1, max: 20, step: 1 },
  futureOpacity: { min: 0, max: 1, step: 0.05 },
}

export const LINE_RANGES: Record<keyof Numbers<ProgressLine>, NumberRange> = {
  width: { min: 0.5, max: 6, step: 0.25 },
  opacity: { min: 0, max: 1, step: 0.05 },
}

export const LABEL_RANGES: Record<keyof Numbers<ProgressLabels>, NumberRange> = {
  dateSize: { min: 12, max: 48, step: 1 },
  detailSize: { min: 9, max: 22, step: 0.5 },
  gap: { min: 0, max: 60, step: 1 },
}

/** The starting values: the glass of the homepage bubbles, round bubbles, a spiral of almost two turns. */
export const FALLBACK_PROGRESS_THEME: ProgressTheme = {
  version: PROGRESS_THEME_VERSION,
  spiral: { size: 1100, turns: 1.3, inner: 110, outer: 390, rotation: -150, clockwise: 1 },
  bubbles: { minSize: 36, maxSize: 132, fullAt: 25, thickness: 1, breath: 0.012, breathSeconds: 7, memorySize: 132 },
  glass: {
    density: 3,
    opacity: 0.84,
    edgeOpacity: 1,
    innerGlow: 1.5,
    saturation: 1.47,
    rimShine: 1.5,
    softHighlight: 0.34,
    sharpness: 0.4,
    glint: 1.5,
    rimLight: 0.55,
    ripple: 1,
    colorFlow: 2,
    beamStrength: 1.5,
    beamColor: '#ff7b00',
    centerBrightness: 1,
    rimWidth: 1,
    rimTint: 0,
    lightAngle: 0,
  },
  days: { minDot: 2.5, maxDot: 8, fullAt: 6, color: '#e11d48', futureOpacity: 0.35 },
  line: { width: 1.5, color: '#0f766e', opacity: 0.75 },
  labels: { dateSize: 22, detailSize: 12, gap: 12, dateColor: '#0f766e' },
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function numberIn(value: unknown, range: NumberRange, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(range.max, Math.max(range.min, value))
}

function colorIn(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value.toLowerCase() : fallback
}

/** The numbers of `ranges` from `value`, in their limits; the rest (colors) comes from `fallback`. */
function ranged<T extends object>(value: unknown, ranges: Record<string, NumberRange>, fallback: T): T {
  const source = isRecord(value) ? value : {}
  const result: Record<string, unknown> = { ...(fallback as Record<string, unknown>) }
  for (const key of Object.keys(ranges)) {
    result[key] = numberIn(source[key], ranges[key], (fallback as Record<string, number>)[key])
  }
  return result as T
}

/** A theme with every value valid; what is missing comes from the fallback. Null if it is not a theme. */
export function validateProgressTheme(input: unknown): ProgressTheme | null {
  if (!isRecord(input)) return null
  const fallback = FALLBACK_PROGRESS_THEME
  const glass = isRecord(input.glass) ? input.glass : {}
  const days = isRecord(input.days) ? input.days : {}
  const line = isRecord(input.line) ? input.line : {}
  const labels = isRecord(input.labels) ? input.labels : {}
  return {
    version: PROGRESS_THEME_VERSION,
    spiral: ranged(input.spiral, SPIRAL_RANGES, fallback.spiral),
    bubbles: ranged(input.bubbles, BUBBLE_RANGES, fallback.bubbles),
    glass: { ...ranged(glass, PROGRESS_GLASS_RANGES, fallback.glass), beamColor: colorIn(glass.beamColor, fallback.glass.beamColor) },
    days: { ...ranged(days, DAY_RANGES, fallback.days), color: colorIn(days.color, fallback.days.color) },
    line: { ...ranged(line, LINE_RANGES, fallback.line), color: colorIn(line.color, fallback.line.color) },
    labels: { ...ranged(labels, LABEL_RANGES, fallback.labels), dateColor: colorIn(labels.dateColor, fallback.labels.dateColor) },
  }
}

/** Diameter of a week bubble with `count` steps: the area grows with the steps, up to `fullAt`. 0 without steps. */
export function bubbleSizeOf(count: number, bubbles: ProgressBubbles): number {
  if (count <= 0) return 0
  const share = Math.sqrt(Math.min(count, bubbles.fullAt) / bubbles.fullAt)
  return bubbles.minSize + (Math.max(bubbles.maxSize, bubbles.minSize) - bubbles.minSize) * share
}

/** Diameter of a day dot with `count` steps. 0 without steps. */
export function dotSizeOf(count: number, days: ProgressDays): number {
  if (count <= 0) return 0
  const share = Math.min(count, days.fullAt) / days.fullAt
  return days.minDot + (Math.max(days.maxDot, days.minDot) - days.minDot) * share
}

export interface SpiralPoint {
  x: number
  y: number
}

/**
 * The spiral of a month: `count` points (one per day) at the same distance from each other along the line, from the
 * middle out, and the path of the line. The middle of the spiral is at 0, 0.
 */
export function spiralLayout(count: number, spiral: ProgressSpiral): { points: SpiralPoint[]; path: string } {
  const center = 0
  const direction = spiral.clockwise >= 0.5 ? 1 : -1
  const start = (spiral.rotation * Math.PI) / 180
  const at = (t: number): SpiralPoint => {
    const radius = spiral.inner + (spiral.outer - spiral.inner) * t
    const angle = start + direction * t * spiral.turns * Math.PI * 2
    return { x: center + radius * Math.cos(angle), y: center + radius * Math.sin(angle) }
  }
  // Fine samples of the line, then the days at even lengths along it.
  const samples = 720
  const line: SpiralPoint[] = []
  const lengths: number[] = [0]
  for (let index = 0; index <= samples; index++) {
    const point = at(index / samples)
    if (index > 0) {
      const previous = line[index - 1]
      lengths.push(lengths[index - 1] + Math.hypot(point.x - previous.x, point.y - previous.y))
    }
    line.push(point)
  }
  const total = lengths[samples]
  const points: SpiralPoint[] = []
  let cursor = 0
  for (let day = 0; day < count; day++) {
    const wanted = count === 1 ? total / 2 : (total * day) / (count - 1)
    while (cursor < samples && lengths[cursor + 1] < wanted) cursor += 1
    const span = lengths[cursor + 1] - lengths[cursor] || 1
    const t = Math.min(1, Math.max(0, (wanted - lengths[cursor]) / span))
    const a = line[cursor]
    const b = line[Math.min(cursor + 1, samples)]
    points.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
  }
  const path = line.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ')
  return { points, path }
}
