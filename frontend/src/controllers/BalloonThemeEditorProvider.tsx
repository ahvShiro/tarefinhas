import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { validateBalloonTheme, type BalloonTheme } from '@/models/balloonTheme'
import { DEFAULT_BALLOON_THEME } from '@/models/defaultBalloonTheme'
import { BalloonThemeEditorContext, type BalloonThemeEditorValue } from './balloonThemeEditorContext'
import { setBalloonTheme } from './balloonThemeStore'
import type { SaveStatus } from './bubbleThemeEditorContext'

// Development only: the dev server has the endpoint (dev-server/balloonThemeAdmin.ts).
const SAVE_ENDPOINT = '/__admin/balloon-theme'

const SAVE_ERRORS: Record<string, string> = {
  'local-only': 'Só é possível salvar pelo endereço localhost, neste computador.',
  'invalid-theme': 'O servidor não aceitou os dados dos balões.',
  'write-failed': 'O servidor não conseguiu gravar o arquivo.',
}

/**
 * State of the "Balões do sistema" admin: the draft theme, the saved default and the save action. The draft is the
 * live balloon theme while the admin is open, so the preview shows each change at once.
 */
export function BalloonThemeEditorProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState<BalloonTheme>(DEFAULT_BALLOON_THEME)
  const [draft, setDraft] = useState<BalloonTheme>(DEFAULT_BALLOON_THEME)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>({ state: 'idle' })

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved])

  // The balloons on the page follow the draft; leaving the admin puts the saved theme back.
  useEffect(() => {
    setBalloonTheme(draft)
  }, [draft])
  useEffect(() => () => setBalloonTheme(DEFAULT_BALLOON_THEME), [])

  const change = useCallback((update: (theme: BalloonTheme) => BalloonTheme) => {
    setDraft(update)
    setSaveStatus({ state: 'idle' })
  }, [])

  const discard = useCallback(() => {
    setDraft(saved)
    setSaveStatus({ state: 'idle' })
  }, [saved])

  const save = useCallback(async () => {
    setSaveStatus({ state: 'saving' })
    try {
      const response = await fetch(SAVE_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      })
      const result: unknown = await response.json().catch(() => null)
      const body = typeof result === 'object' && result !== null ? (result as { theme?: unknown; error?: unknown }) : {}
      const theme = response.ok ? validateBalloonTheme(body.theme) : null
      if (theme === null) {
        const message = SAVE_ERRORS[String(body.error)] ?? 'O servidor de desenvolvimento não respondeu como esperado.'
        setSaveStatus({ state: 'error', message })
        return
      }
      setSaved(theme)
      setDraft(theme)
      setSaveStatus({ state: 'saved' })
    } catch {
      setSaveStatus({ state: 'error', message: 'Sem resposta do servidor de desenvolvimento. Ele está rodando?' })
    }
  }, [draft])

  // Warns before the page closes with changes that are not saved.
  useEffect(() => {
    if (!dirty) return
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [dirty])

  const value = useMemo<BalloonThemeEditorValue>(
    () => ({ draft, dirty, saveStatus, change, save, discard }),
    [draft, dirty, saveStatus, change, save, discard],
  )

  return <BalloonThemeEditorContext.Provider value={value}>{children}</BalloonThemeEditorContext.Provider>
}
