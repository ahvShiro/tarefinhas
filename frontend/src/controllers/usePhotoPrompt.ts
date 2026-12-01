import { useCallback, useState, useSyncExternalStore } from 'react'
import type { MiniTask } from '@/models/miniTask'
import { preferenceStore } from '@/models/repositories/preferenceStore'
import { useAuth } from './useAuth'
import { useAttachments } from './useAttachments'

/**
 * Suggests a photo when a step without any record is checked as done. Call `beforeToggle` with the step as it was
 * before the click; the suggestion opens only when it goes from not done to done, has no attachment at all (a text
 * or a file counts as much as a photo), attachments work here and the person did not choose "Não perguntar de novo".
 */
export function usePhotoPrompt() {
  const { accountId } = useAuth()
  const { available, attachmentsOf } = useAttachments()
  const preferences = useSyncExternalStore(preferenceStore.subscribe, () => preferenceStore.get(accountId))
  const [promptId, setPromptId] = useState<string | null>(null)

  const beforeToggle = useCallback(
    (miniTask: MiniTask | undefined) => {
      if (!miniTask || miniTask.done || !available || preferences.photoPromptOff) return
      if (attachmentsOf(miniTask.id).length > 0) return
      setPromptId(miniTask.id)
    },
    [available, preferences.photoPromptOff, attachmentsOf],
  )

  const close = useCallback(() => setPromptId(null), [])

  const turnOff = useCallback(() => {
    if (accountId !== null) preferenceStore.set(accountId, { ...preferenceStore.get(accountId), photoPromptOff: true })
    setPromptId(null)
  }, [accountId])

  return { promptId, beforeToggle, close, turnOff }
}
