// Light or dark look (S2). Kept per browser (not per account), so the homepage and the first paint after a reload
// already know it. `index.html` has a tiny script with the same key and rules, run before the page paints, so the
// screen does not flash light first: keep both in step.

export type ThemeChoice = 'system' | 'light' | 'dark'

export const THEME_KEY = 'tarefinhas.theme'
const DARK_QUERY = '(prefers-color-scheme: dark)'

/** The saved choice. Nothing saved means light: the app never turns dark without the person asking. */
export function readThemeChoice(): ThemeChoice {
  try {
    const saved = window.localStorage.getItem(THEME_KEY)
    return saved === 'dark' || saved === 'system' ? saved : 'light'
  } catch {
    return 'light'
  }
}

/** True when the screen must be dark: the choice, or the system's when the choice is "system". */
export function isDark(choice: ThemeChoice): boolean {
  if (choice === 'system') return window.matchMedia(DARK_QUERY).matches
  return choice === 'dark'
}

/** Puts the `dark` class on `<html>` (the shadcn tokens of `.dark` in `index.css` take over). */
export function applyTheme(choice: ThemeChoice): void {
  document.documentElement.classList.toggle('dark', isDark(choice))
}

/** Saves the choice ("light", the default, removes it) and applies it. */
export function saveThemeChoice(choice: ThemeChoice): void {
  try {
    if (choice === 'light') window.localStorage.removeItem(THEME_KEY)
    else window.localStorage.setItem(THEME_KEY, choice)
  } catch {
    // Blocked storage: the choice lasts until the page reloads.
  }
  applyTheme(choice)
}

/** Calls `onChange` when the system switches between light and dark. */
export function watchSystemTheme(onChange: () => void): () => void {
  const query = window.matchMedia(DARK_QUERY)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}
