// Motions of the glass bubbles of the app. The main one: putting a step in "Em foco" (the wax pours into the
// slot and settles with a wobble) and taking it out (it swells off the slot like a drop and trails the pointer).
// The bubble that starts a motion (the drop) and the one that plays it (the card that appears) are different
// elements, so the drop leaves the motion here, by step id, for the card to take when it mounts.
import type { BubbleShapeFrame } from './glassRenderer'

export type PendingMotion = { kind: 'pour'; from: DOMRect } | { kind: 'land' }

const FRESH_MS = 8000
const pending = new Map<string, { motion: PendingMotion; at: number; takenAt?: number }>()

/** The step was dropped in "Em foco" from `from` (the rect of the bubble under the pointer, on the screen). */
export function queuePour(miniTaskId: string, from: DOMRect) {
  pending.set(miniTaskId, { motion: { kind: 'pour', from }, at: performance.now() })
}

/** The step was dropped back in the bank. */
export function queueLand(miniTaskId: string) {
  pending.set(miniTaskId, { motion: { kind: 'land' }, at: performance.now() })
}

export function forgetMotion(miniTaskId: string) {
  pending.delete(miniTaskId)
}

/**
 * The motion left for this step, if any. It stays a moment after it is taken: in development React mounts the
 * card twice, and the second mount must play it too.
 */
export function takeMotion(miniTaskId: string): PendingMotion | undefined {
  const item = pending.get(miniTaskId)
  if (!item) return undefined
  const now = performance.now()
  if (now - item.at > FRESH_MS || (item.takenAt !== undefined && now - item.takenAt > 200)) {
    pending.delete(miniTaskId)
    return undefined
  }
  if (item.takenAt === undefined) {
    item.takenAt = now
    window.setTimeout(() => {
      if (pending.get(miniTaskId) === item) pending.delete(miniTaskId)
    }, 300)
  }
  return item.motion
}

export interface MotionTarget {
  box: HTMLElement
  canvas: HTMLElement
  content: HTMLElement | null
  /** The color under a step in a slot of "Em foco": it shows with the text, at the end of the pour. */
  backing?: HTMLElement | null
}

export type MotionFrame = (now: number) => BubbleShapeFrame | null

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

function place(target: MotionTarget, dx: number, dy: number, sx: number, sy: number, opacity: number) {
  const transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`
  // A step in a slot is cut at the slot; while it flows in, it must show outside it.
  target.box.style.overflow = 'visible'
  target.canvas.style.transform = transform
  if (target.content) {
    target.content.style.transform = transform
    target.content.style.opacity = String(opacity)
  }
  if (target.backing) target.backing.style.opacity = String(opacity)
}

export function resetMotion(target: MotionTarget) {
  target.box.style.overflow = ''
  target.canvas.style.transform = ''
  if (target.content) {
    target.content.style.transform = ''
    target.content.style.opacity = ''
  }
  if (target.backing) target.backing.style.opacity = ''
}

/** Settling wobble: starts flat and wide (the splat), swings and stops. `u` goes from 0 to 1. */
function wobble(u: number, amount: number): BubbleShapeFrame {
  const w = Math.cos(u * Math.PI * 3) * (1 - u) ** 2 * amount
  return { stretch: 0, dirX: 1, dirY: 0, squashX: 1 + w, squashY: 1 - w }
}

const POUR_MS = 760
const POUR_TRAVEL = 0.42 // share of the time spent flowing to the slot; the rest is the wobble

/** Wax pouring into the slot: from the drop point it stretches toward the slot, flows in and settles. */
export function pourMotion(
  target: MotionTarget,
  from: DOMRect,
  start: number,
  /** How docked the shape is at the start (the balloon that was dropped, 0) and at the end (1 in a slot). */
  dock: { from: number; to: number } = { from: 0, to: 0 },
): MotionFrame {
  let to: DOMRect | null = null
  let finished = false
  return (now) => {
    if (finished) return null
    const t = clamp01((now - start) / POUR_MS)
    to ??= target.box.getBoundingClientRect()
    const zoom = target.box.offsetWidth > 0 ? to.width / target.box.offsetWidth || 1 : 1
    const dx0 = (from.left + from.width / 2 - (to.left + to.width / 2)) / zoom
    const dy0 = (from.top + from.height / 2 - (to.top + to.height / 2)) / zoom
    const sx0 = to.width > 0 ? from.width / to.width : 1
    const sy0 = to.height > 0 ? from.height / to.height : 1
    const distance = Math.hypot(dx0, dy0)
    const opacity = clamp01((t - 0.32) / 0.3)

    if (t >= 1) {
      finished = true
      resetMotion(target)
      return null
    }
    if (t < POUR_TRAVEL) {
      const u = t / POUR_TRAVEL
      const e = easeInOut(u)
      place(target, dx0 * (1 - e), dy0 * (1 - e), sx0 + (1 - sx0) * e, sy0 + (1 - sy0) * e, opacity)
      // The front reaches for the slot first, like a drop of wax: the bubble leans toward it and thins.
      const reach = Math.sin(Math.PI * u) * (0.22 + 0.35 * clamp01(distance / 60))
      const dirX = distance > 1 ? -dx0 / distance : 0
      const dirY = distance > 1 ? dy0 / distance : -1 // the screen y goes down; the shader y goes up
      // It takes the shape of the slot while it flows in.
      return { stretch: reach, dirX, dirY, squashX: 1, squashY: 1, dock: dock.from + (dock.to - dock.from) * e }
    }
    place(target, 0, 0, 1, 1, opacity)
    return { ...wobble((t - POUR_TRAVEL) / (1 - POUR_TRAVEL), 0.07), dock: dock.to }
  }
}

const LAND_MS = 620

/** Back in the bank: it lands where it was dropped and wobbles. */
export function landMotion(target: MotionTarget, start: number): MotionFrame {
  let finished = false
  return (now) => {
    if (finished) return null
    const t = clamp01((now - start) / LAND_MS)
    if (t >= 1) {
      finished = true
      resetMotion(target)
      return null
    }
    const grow = 0.9 + 0.1 * easeInOut(clamp01(t / 0.35))
    place(target, 0, 0, grow, grow, 1)
    return wobble(t, 0.1)
  }
}

const DETACH_MS = 560

/**
 * The copy that follows the pointer while a step is dragged: it swells off its slot (flat at first, then round,
 * with a wobble) and, while it moves, trails behind the pointer like a drop.
 */
export function followMotion(
  target: MotionTarget,
  start: number,
  /** Leaving a slot of "Em foco": from the slot shape (1) back to a balloon (0). */
  dock?: { from: number; to: number },
): MotionFrame {
  let previous: { x: number; y: number; at: number } | null = null
  let vx = 0
  let vy = 0
  let stretch = 0
  return (now) => {
    const rect = target.box.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 2
    if (previous) {
      const dt = Math.max(1, now - previous.at)
      vx = vx * 0.7 + ((x - previous.x) / dt) * 1000 * 0.3
      vy = vy * 0.7 + ((y - previous.y) / dt) * 1000 * 0.3
    }
    previous = { x, y, at: now }
    const speed = Math.hypot(vx, vy)
    stretch += (Math.min(0.4, speed / 2600) - stretch) * 0.25
    const u = clamp01((now - start) / DETACH_MS)
    const w = Math.cos(u * Math.PI * 2.5) * (1 - u) ** 2 * -0.14
    return {
      stretch,
      // The tail is behind the motion.
      dirX: speed > 1 ? -vx / speed : 0,
      dirY: speed > 1 ? vy / speed : -1,
      squashX: 1 - w,
      squashY: 1 + w,
      // Leaving a slot, it goes from the slot shape back to a bubble.
      dock: dock ? dock.from + (dock.to - dock.from) * Math.min(1, u * 1.6) : undefined,
    }
  }
}
