// The "Progresso" theme in use now. It starts as the saved default; the admin page changes it while you edit, so the
// preview there shows each change at once. Components use `useProgressTheme`.
import { useSyncExternalStore } from 'react'
import type { ProgressTheme } from '@/models/progressTheme'
import { DEFAULT_PROGRESS_THEME } from '@/models/defaultProgressTheme'

let current: ProgressTheme = DEFAULT_PROGRESS_THEME
const listeners = new Set<() => void>()

export function getProgressTheme(): ProgressTheme {
  return current
}

export function setProgressTheme(theme: ProgressTheme) {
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

export function useProgressTheme(): ProgressTheme {
  return useSyncExternalStore(subscribe, getProgressTheme, getProgressTheme)
}
