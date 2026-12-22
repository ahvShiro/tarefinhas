import type { PhotoSize, StepAttachment, StepFile, StepText, TaskPhoto } from '../stepAttachment'
import { ApiError, apiUrl, request } from './apiClient'

// Step attachments (texts, photos and light files) are saved by the API (`/attachments`, `StepAttachmentController`
// in the backend). Photos and files are served by the API after it checks the login cookie.

export class AttachmentStoreError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const GENERIC = 'Não foi possível concluir. Tente de novo.'

// Shape of the API (`StepAttachmentResponse` in the backend). Null fields become undefined, as in the models.
interface ApiArchivedStep {
  stepText: string
  stepPosition: number
  mainTaskId: string
  mainTaskName: string
  mainTaskDescription: string
  mainTaskColor: string
  doneAt: string
}

interface ApiAttachment {
  id: string
  miniTaskId: string
  kind: string
  text: string | null
  width: number | null
  height: number | null
  name: string | null
  size: number | null
  contentType: string | null
  createdAt: string
  updatedAt: string | null
  archived: ApiArchivedStep | null
}

/** An attachment from the API, or null when it is of an unknown kind or misses a field. */
function toAttachment(api: ApiAttachment): StepAttachment | null {
  const base = {
    id: api.id,
    miniTaskId: api.miniTaskId,
    createdAt: api.createdAt,
    ...(api.archived ? { archived: { ...api.archived } } : {}),
  }
  if (api.kind === 'text' && typeof api.text === 'string') {
    return { ...base, kind: 'text', text: api.text, ...(api.updatedAt ? { updatedAt: api.updatedAt } : {}) }
  }
  if (api.kind === 'photo' && typeof api.width === 'number' && typeof api.height === 'number') {
    return { ...base, kind: 'photo', contentType: 'image/jpeg', width: api.width, height: api.height }
  }
  if (api.kind === 'file' && typeof api.name === 'string' && typeof api.size === 'number' && api.contentType) {
    return { ...base, kind: 'file', name: api.name, size: api.size, contentType: api.contentType }
  }
  return null
}

function toSavedText(api: ApiAttachment): StepText {
  const text = toAttachment(api)
  if (text?.kind !== 'text') throw new AttachmentStoreError(0, GENERIC)
  return text
}

function toSavedPhoto(api: ApiAttachment): TaskPhoto {
  const photo = toAttachment(api)
  if (photo?.kind !== 'photo') throw new AttachmentStoreError(0, GENERIC)
  return photo
}

function toSavedFile(api: ApiAttachment): StepFile {
  const file = toAttachment(api)
  if (file?.kind !== 'file') throw new AttachmentStoreError(0, GENERIC)
  return file
}

/** Calls the API, turning its errors into the error of this store (the 401 is handled centrally). */
async function api<T>(path: string, options?: Parameters<typeof request>[1]): Promise<T> {
  try {
    return await request<T>(path, options)
  } catch (error) {
    if (error instanceof ApiError) throw new AttachmentStoreError(error.status, error.message)
    throw error
  }
}

export async function listAttachments(): Promise<StepAttachment[]> {
  const saved = await api<ApiAttachment[]>('/attachments')
  return saved.flatMap((item) => toAttachment(item) ?? [])
}

/** Sends the original image; the API checks it, scales it down and keeps a JPEG and a thumbnail. */
export async function uploadPhoto(miniTaskId: string, file: File): Promise<TaskPhoto> {
  const body = new FormData()
  body.append('photo', file)
  const saved = await api<ApiAttachment>(`/mini-tasks/${encodeURIComponent(miniTaskId)}/attachments/photos`, {
    method: 'POST',
    body,
  })
  return toSavedPhoto(saved)
}

/** Sends the file as it is; the API checks its type by the extension and the first bytes. */
export async function uploadFile(miniTaskId: string, file: File): Promise<StepFile> {
  const body = new FormData()
  body.append('file', file)
  const saved = await api<ApiAttachment>(`/mini-tasks/${encodeURIComponent(miniTaskId)}/attachments/files`, {
    method: 'POST',
    body,
  })
  return toSavedFile(saved)
}

export async function createText(miniTaskId: string, text: string): Promise<StepText> {
  const saved = await api<ApiAttachment>(`/mini-tasks/${encodeURIComponent(miniTaskId)}/attachments/texts`, {
    method: 'POST',
    body: { text },
  })
  return toSavedText(saved)
}

export async function updateText(textId: string, text: string): Promise<StepText> {
  const saved = await api<ApiAttachment>(`/attachments/${encodeURIComponent(textId)}`, {
    method: 'PATCH',
    body: { text },
  })
  return toSavedText(saved)
}

export async function deleteAttachment(attachmentId: string): Promise<void> {
  await api<void>(`/attachments/${encodeURIComponent(attachmentId)}`, { method: 'DELETE' })
}

/** Address of a photo, for `<img src>`. The API serves it after checking the login cookie. */
export function photoUrl(photoId: string, size: PhotoSize = 'full'): string {
  return apiUrl(`/attachments/${encodeURIComponent(photoId)}/photo?size=${size}`)
}

/** Address that makes the browser save the photo as a file instead of showing it. */
export function photoDownloadUrl(photoId: string): string {
  return `${photoUrl(photoId)}&download=true`
}

/** Address of a file itself, for download links. The API always sends it as a download. */
export function attachmentFileUrl(fileId: string): string {
  return apiUrl(`/attachments/${encodeURIComponent(fileId)}/file`)
}

/** The content of a photo or file, to put in a .zip or show in the viewer. */
export async function fetchAttachmentBlob(attachment: Pick<StepAttachment, 'id' | 'kind'>): Promise<Blob> {
  const url = attachment.kind === 'photo' ? photoUrl(attachment.id) : attachmentFileUrl(attachment.id)
  let response: Response
  try {
    response = await fetch(url, { credentials: 'include' })
  } catch {
    throw new AttachmentStoreError(0, 'Não foi possível falar com o servidor. Tente de novo.')
  }
  if (!response.ok) throw new AttachmentStoreError(response.status, 'Um dos anexos não foi encontrado.')
  return response.blob()
}
