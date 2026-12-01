import savedTheme from '@/config/progress-theme.json'
import { FALLBACK_PROGRESS_THEME, validateProgressTheme, type ProgressTheme } from './progressTheme'

/** The default theme of "Progresso": the one the admin page saved in the project. */
export const DEFAULT_PROGRESS_THEME: ProgressTheme = validateProgressTheme(savedTheme) ?? FALLBACK_PROGRESS_THEME
