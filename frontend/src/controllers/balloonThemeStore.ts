// The balloon theme in use now. It starts as the saved default; the admin page changes it while you edit, so the
// preview there shows each change at once. The renderer reads it every frame; components use `useBalloonTheme`.
import { useSyncExternalStore } from 'react'
import type { BalloonTheme } from '@/models/balloonTheme'
import { DEFAULT_BALLOON_THEME } from '@/models/defaultBalloonTheme'

let current: BalloonTheme = DEFAULT_BALLOON_THEME
const listeners = new Set<() => void>()

export function getBalloonTheme(): BalloonTheme {
  return current
}

export function setBalloonTheme(theme: BalloonTheme) {
  if (theme === current) return
  current = theme
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useBalloonTheme(): BalloonTheme {
  return useSyncExternalStore(subscribe, getBalloonTheme, getBalloonTheme)
}
