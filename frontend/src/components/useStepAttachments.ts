import { useState } from 'react'
import { useAttachments } from '@/controllers/useAttachments'
import { useToast } from '@/controllers/useToast'
import type { MiniTask } from '@/models/miniTask'

/** State shared by the "Anexar" button (top of the dialog) and the list of what is attached (in the body). */
export interface StepAttachmentsState {
  miniTask: MiniTask
  /** Photos and files only with the dev server; texts always. */
  photosAndFilesAvailable: boolean
  loading: boolean
  sending: boolean
  error: string | null
  loadError: string | null
  sendPhotos: (files: File[]) => Promise<void>
  sendFiles: (files: File[]) => Promise<void>
  /** Saves a new text, or changes `textId`. Returns false and shows the error when it did not save. */
  saveText: (text: string, textId?: string) => Promise<{ ok: true } | { ok: false; message: string }>
  remove: (attachmentId: string) => Promise<void>
}

/** Sending and taking out what proves how a step was done: photos, texts and light files. */
export function useStepAttachments(miniTask: MiniTask): StepAttachmentsState {
  const { photosAndFilesAvailable, loading, loadError, uploadPhotos, uploadFiles, addText, editText, deleteAttachment } =
    useAttachments()
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { toast } = useToast()

  async function sendPhotos(files: File[]) {
    if (files.length === 0) return
    setSending(true)
    setError(null)
    const result = await uploadPhotos(miniTask.id, files)
    setSending(false)
    if (!result.ok) setError(result.message)
    else toast(files.length === 1 ? 'Foto enviada.' : `${files.length} fotos enviadas.`)
  }

  async function sendFiles(files: File[]) {
    if (files.length === 0) return
    setSending(true)
    setError(null)
    const result = await uploadFiles(miniTask.id, files)
    setSending(false)
    if (!result.ok) setError(result.message)
    else toast(files.length === 1 ? 'Arquivo enviado.' : `${files.length} arquivos enviados.`)
  }

  async function saveText(text: string, textId?: string) {
    setError(null)
    const result = textId ? await editText(textId, text) : await addText(miniTask.id, text)
    if (result.ok) toast(textId ? 'Texto alterado.' : 'Texto salvo.')
    return result
  }

  async function remove(attachmentId: string) {
    setError(null)
    const result = await deleteAttachment(attachmentId)
    if (!result.ok) setError(result.message)
  }

  return { miniTask, photosAndFilesAvailable, loading, sending, error, loadError, sendPhotos, sendFiles, saveText, remove }
}
