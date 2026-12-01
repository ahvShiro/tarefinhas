import { createAccountStore } from './accountStore'

// Old step notes, from before texts existed: they lived in this browser, one per step. The AttachmentsProvider
// reads them once, turns each into a text of its step (saved with the photos) and empties this store.

/** Old notes by miniTask id. */
export type LegacyNotes = Record<string, { text: string }>

function parseNotes(data: unknown): LegacyNotes {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return {}
  const notes: LegacyNotes = {}
  for (const [miniTaskId, value] of Object.entries(data)) {
    if (typeof value !== 'object' || value === null) continue
    const { text } = value as Record<string, unknown>
    if (typeof text === 'string' && text.trim() !== '') notes[miniTaskId] = { text: text.trim() }
  }
  return notes
}

const EMPTY: LegacyNotes = {}
export const noteStore = createAccountStore<LegacyNotes>('tarefinhas.notes.', parseNotes, EMPTY)
