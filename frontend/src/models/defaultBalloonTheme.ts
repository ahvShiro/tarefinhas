import savedTheme from '@/config/balloon-theme.json'
import { FALLBACK_BALLOON_THEME, validateBalloonTheme, type BalloonTheme } from './balloonTheme'

/** The default theme of the balloons of the app: the one the admin page saved in the project. */
export const DEFAULT_BALLOON_THEME: BalloonTheme = validateBalloonTheme(savedTheme) ?? FALLBACK_BALLOON_THEME
