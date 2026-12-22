import { useCallback, useState } from 'react'
import type { MiniTask } from '@/models/miniTask'
import { useAttachments } from './useAttachments'
import { usePreferences } from './usePreferences'
import { useToast } from './useToast'

/**
 * Suggests a photo when a step without any record is checked as done. Call `beforeToggle` with the step as it was
 * before the click; the suggestion opens only when it goes from not done to done, has no attachment at all (a text
 * or a file counts as much as a photo), photos can be sent here and the person did not choose "Não perguntar de novo".
 */
export function usePhotoPrompt() {
  const { photosAndFilesAvailable, attachmentsOf } = useAttachments()
  const { preferences, update } = usePreferences()
  const { toast } = useToast()
  const [promptId, setPromptId] = useState<string | null>(null)

  const beforeToggle = useCallback(
    (miniTask: MiniTask | undefined) => {
      if (!miniTask || miniTask.done || !photosAndFilesAvailable || preferences.photoPromptOff) return
      if (attachmentsOf(miniTask.id).length > 0) return
      setPromptId(miniTask.id)
    },
    [photosAndFilesAvailable, preferences.photoPromptOff, attachmentsOf],
  )

  const close = useCallback(() => setPromptId(null), [])

  // "Não perguntar de novo": saved in the account. The dialog closes at once; a refusal only shows a notice.
  const turnOff = useCallback(() => {
    setPromptId(null)
    void update({ photoPromptOff: true }).then((result) => {
      if (!result.ok) toast(result.message, 'error')
    })
  }, [update, toast])

  return { promptId, beforeToggle, close, turnOff }
}
