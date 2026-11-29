import { createContext } from 'react'
import type { BalloonTheme } from '@/models/balloonTheme'
import type { SaveStatus } from './bubbleThemeEditorContext'

export interface BalloonThemeEditorValue {
  /** The theme on the admin page now. The preview (and every balloon on the page) shows it. */
  draft: BalloonTheme
  /** True when the draft is different from the saved default. */
  dirty: boolean
  saveStatus: SaveStatus
  /** Changes the draft. `update` gets the draft and returns the new one. */
  change(update: (theme: BalloonTheme) => BalloonTheme): void
  /** Writes the draft to the project as the default theme. */
  save(): Promise<void>
  /** Puts the saved default back in the draft. */
  discard(): void
}

export const BalloonThemeEditorContext = createContext<BalloonThemeEditorValue | null>(null)
