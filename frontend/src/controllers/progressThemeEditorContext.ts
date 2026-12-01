import { createContext } from 'react'
import type { ProgressTheme } from '@/models/progressTheme'
import type { SaveStatus } from './bubbleThemeEditorContext'

export interface ProgressThemeEditorValue {
  /** The theme on the admin page now. The preview (and the spiral on the page) shows it. */
  draft: ProgressTheme
  /** True when the draft is different from the saved default. */
  dirty: boolean
  saveStatus: SaveStatus
  /** Changes the draft. `update` gets the draft and returns the new one. */
  change(update: (theme: ProgressTheme) => ProgressTheme): void
  /** Writes the draft to the project as the default theme. */
  save(): Promise<void>
  /** Puts the saved default back in the draft. */
  discard(): void
}

export const ProgressThemeEditorContext = createContext<ProgressThemeEditorValue | null>(null)
