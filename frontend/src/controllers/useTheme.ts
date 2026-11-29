import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { applyTheme, readThemeChoice, saveThemeChoice, watchSystemTheme, type ThemeChoice } from '@/models/theme'

const listeners = new Set<() => void>()
let choice: ThemeChoice | null = null

function current(): ThemeChoice {
  choice ??= readThemeChoice()
  return choice
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The look of the app (Claro, the default; Escuro; Igual ao sistema) and a way to change it. */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, current, () => 'light' as ThemeChoice)

  // While on "Sistema", follow the system when it switches.
  useEffect(() => watchSystemTheme(() => applyTheme(current())), [])

  const setTheme = useCallback((next: ThemeChoice) => {
    choice = next
    saveThemeChoice(next)
    listeners.forEach((listener) => listener())
  }, [])

  return { theme, setTheme }
}
