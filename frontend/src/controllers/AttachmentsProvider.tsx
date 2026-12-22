import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  PHOTOS_AND_FILES_AVAILABLE,
  AttachmentStoreError,
  archiveStepAttachments,
  createText,
  deleteAttachment as removeAttachment,
  dropStepAttachments,
  fetchAttachmentBlob,
  listAttachments,
  updateText,
  uploadFile,
  uploadPhoto,
} from '@/models/repositories/attachmentStore'
import type { MainTask } from '@/models/mainTask'
import type { MiniTask } from '@/models/miniTask'
import {
  MAX_FILE_BYTES,
  MAX_PHOTO_BYTES,
  archivedStepOf,
  isAcceptedFile,
  type StepAttachment,
  type StepFile,
  type StepText,
  type TaskPhoto,
} from '@/models/stepAttachment'
import { downloadBlob, textFile } from '@/lib/download'
import { createZip } from '@/lib/zip'
import {
  AttachmentsContext,
  type AttachmentDownload,
  type AttachmentResult,
  type AttachmentsContextValue,
} from './attachmentsContext'
import { useAuth } from './useAuth'

function messageOf(error: unknown): string {
  return error instanceof AttachmentStoreError ? error.message : 'Não foi possível concluir. Tente de novo.'
}

const byCreation = (a: StepAttachment, b: StepAttachment) => a.createdAt.localeCompare(b.createdAt)

/**
 * What proves how each step was done: photos, texts and light files. Loads them once and keeps the list as they
 * come and go.
 */
export function AttachmentsProvider({ children }: { children: ReactNode }) {
  const { accountId } = useAuth()
  const [attachments, setAttachments] = useState<StepAttachment[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  // Loads again when another account signs in.
  useEffect(() => {
    if (accountId === null) return
    let cancelled = false
    listAttachments()
      .then((loaded) => {
        if (cancelled) return
        setAttachments(loaded)
        setLoading(false)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setLoadError(messageOf(error))
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [accountId])

  const attachmentsOf = useCallback(
    (miniTaskId: string) => attachments.filter((item) => item.miniTaskId === miniTaskId).sort(byCreation),
    [attachments],
  )
  const photos = useMemo(() => attachments.filter((item): item is TaskPhoto => item.kind === 'photo'), [attachments])
  const photosOf = useCallback(
    (miniTaskId: string) => attachmentsOf(miniTaskId).filter((item): item is TaskPhoto => item.kind === 'photo'),
    [attachmentsOf],
  )
  const textsOf = useCallback(
    (miniTaskId: string) => attachmentsOf(miniTaskId).filter((item): item is StepText => item.kind === 'text'),
    [attachmentsOf],
  )
  const filesOf = useCallback(
    (miniTaskId: string) => attachmentsOf(miniTaskId).filter((item): item is StepFile => item.kind === 'file'),
    [attachmentsOf],
  )

  const uploadPhotos = useCallback(async (miniTaskId: string, files: File[]): Promise<AttachmentResult> => {
    for (const file of files) {
      if (!file.type.startsWith('image/')) return { ok: false, message: `“${file.name}” não é uma imagem.` }
      if (file.size > MAX_PHOTO_BYTES) return { ok: false, message: `“${file.name}” passa de 20 MB.` }
      try {
        const saved = await uploadPhoto(miniTaskId, file)
        setAttachments((list) => [...list, saved])
      } catch (error) {
        return { ok: false, message: messageOf(error) }
      }
    }
    return { ok: true }
  }, [])

  const uploadFiles = useCallback(async (miniTaskId: string, files: File[]): Promise<AttachmentResult> => {
    for (const file of files) {
      if (!isAcceptedFile(file.name)) return { ok: false, message: `“${file.name}”: esse tipo de arquivo não é aceito.` }
      if (file.size > MAX_FILE_BYTES) return { ok: false, message: `“${file.name}” passa de 10 MB.` }
      if (file.size === 0) return { ok: false, message: `“${file.name}” está vazio.` }
      try {
        const saved = await uploadFile(miniTaskId, file)
        setAttachments((list) => [...list, saved])
      } catch (error) {
        return { ok: false, message: `“${file.name}”: ${messageOf(error)}` }
      }
    }
    return { ok: true }
  }, [])

  const addText = useCallback(async (miniTaskId: string, text: string): Promise<AttachmentResult> => {
    try {
      const saved = await createText(miniTaskId, text)
      setAttachments((list) => [...list, saved])
      return { ok: true }
    } catch (error) {
      return { ok: false, message: messageOf(error) }
    }
  }, [])

  const editText = useCallback(async (textId: string, text: string): Promise<AttachmentResult> => {
    try {
      const saved = await updateText(textId, text)
      // The API sends `archived` too; keep what the list had if the answer has none (a step deleted just now).
      setAttachments((list) =>
        list.map((item) => (item.id === textId ? { ...saved, archived: saved.archived ?? item.archived } : item)),
      )
      return { ok: true }
    } catch (error) {
      return { ok: false, message: messageOf(error) }
    }
  }, [])

  const deleteAttachments = useCallback(
    async (attachmentIds: string[]): Promise<AttachmentResult> => {
      for (const attachmentId of attachmentIds) {
        const attachment = attachments.find((item) => item.id === attachmentId)
        if (!attachment) continue
        try {
          await removeAttachment(attachment)
          setAttachments((list) => list.filter((item) => item.id !== attachmentId))
        } catch (error) {
          return { ok: false, message: messageOf(error) }
        }
      }
      return { ok: true }
    },
    [attachments],
  )

  const deleteAttachment = useCallback(
    (attachmentId: string) => deleteAttachments([attachmentId]),
    [deleteAttachments],
  )

  // The API settles the texts by itself when it deletes the step. Only steps with photos or files call the dev
  // server; the list on screen changes for all kinds.
  const settleDeletedSteps = useCallback(
    async (steps: { miniTask: MiniTask; mainTask: MainTask }[]): Promise<AttachmentResult> => {
      const withAttachments = new Set(attachments.map((item) => item.miniTaskId))
      const withLocal = new Set(attachments.filter((item) => item.kind !== 'text').map((item) => item.miniTaskId))
      for (const { miniTask, mainTask } of steps) {
        if (!withAttachments.has(miniTask.id)) continue
        const local = withLocal.has(miniTask.id)
        try {
          if (miniTask.done) {
            const archived = archivedStepOf(miniTask, mainTask)
            if (local) await archiveStepAttachments(miniTask.id, archived)
            setAttachments((list) =>
              list.map((item) => (item.miniTaskId === miniTask.id ? { ...item, archived } : item)),
            )
          } else {
            if (local) await dropStepAttachments(miniTask.id)
            setAttachments((list) => list.filter((item) => item.miniTaskId !== miniTask.id))
          }
        } catch (error) {
          return { ok: false, message: messageOf(error) }
        }
      }
      return { ok: true }
    },
    [attachments],
  )

  const downloadAttachments = useCallback(
    async (files: AttachmentDownload[], zipName: string): Promise<AttachmentResult> => {
      try {
        const contents = await Promise.all(
          files.map(async ({ attachment, fileName, date }) => {
            const blob = attachment.kind === 'text' ? textFile(attachment.text) : await fetchAttachmentBlob(attachment.id)
            return { name: fileName, date, data: new Uint8Array(await blob.arrayBuffer()) }
          }),
        )
        downloadBlob(createZip(contents), zipName)
        return { ok: true }
      } catch (error) {
        return { ok: false, message: messageOf(error) }
      }
    },
    [],
  )

  const value = useMemo<AttachmentsContextValue>(
    () => ({
      photosAndFilesAvailable: PHOTOS_AND_FILES_AVAILABLE,
      loading,
      loadError,
      attachments,
      photos,
      attachmentsOf,
      photosOf,
      textsOf,
      filesOf,
      uploadPhotos,
      uploadFiles,
      addText,
      editText,
      deleteAttachment,
      deleteAttachments,
      settleDeletedSteps,
      downloadAttachments,
    }),
    [
      loading,
      loadError,
      attachments,
      photos,
      attachmentsOf,
      photosOf,
      textsOf,
      filesOf,
      uploadPhotos,
      uploadFiles,
      addText,
      editText,
      deleteAttachment,
      deleteAttachments,
      settleDeletedSteps,
      downloadAttachments,
    ],
  )

  return <AttachmentsContext.Provider value={value}>{children}</AttachmentsContext.Provider>
}
