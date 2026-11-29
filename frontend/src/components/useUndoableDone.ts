import { useCallback, useEffect, useRef, useState } from 'react'
import { UNDO_DELAY_MS } from './useUndoableDelete'

/** The step just checked as done; it already left the bank and "Em foco". */
export interface JustDone {
  id: string
  text: string
}

/**
 * A done step leaves the screen at once (it goes to "Concluídas" in the profile). For a few seconds "Desfazer"
 * checks it back as not done, so a slip does not hide a step. Unlike deleting, nothing waits: the API already has it.
 */
export function useUndoableDone(uncheck: (miniTaskId: string) => void) {
  const [justDone, setJustDone] = useState<JustDone | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const announce = useCallback((step: JustDone) => {
    window.clearTimeout(timer.current)
    setJustDone(step)
    timer.current = window.setTimeout(() => setJustDone(null), UNDO_DELAY_MS)
  }, [])

  const undo = useCallback(() => {
    window.clearTimeout(timer.current)
    setJustDone((current) => {
      if (current) uncheck(current.id)
      return null
    })
  }, [uncheck])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  return { justDone, announce, undo }
}
