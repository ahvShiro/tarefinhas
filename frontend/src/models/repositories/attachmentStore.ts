import type { ArchivedStep, StepAttachment, StepFile, StepText, TaskPhoto } from '../stepAttachment'
import { ApiError, request } from './apiClient'

// Texts are saved by the API (`/attachments`, `StepAttachmentController` in the backend). Photos and files still live
// on this computer, saved by the dev server (`dev-server/stepAttachments.ts`, the account of the login cookie); when
// the backend gets them, only this file changes.

const ENDPOINT = '/__local/attachments'

/** Photos and files work only with the dev server (`npm run dev`). Texts work everywhere. */
export const PHOTOS_AND_FILES_AVAILABLE = import.meta.env.DEV

export class AttachmentStoreError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const MESSAGES: Record<string, string> = {
  'too-large': 'A foto passa de 20 MB.',
  'not-an-image': 'O arquivo não é uma imagem JPEG, PNG, GIF ou WebP.',
  'file-too-large': 'O arquivo passa de 10 MB.',
  'file-type': 'Esse tipo de arquivo não é aceito.',
  'file-content': 'O conteúdo do arquivo não bate com o tipo dele.',
  'empty-file': 'O arquivo está vazio.',
  'signed-out': 'Sua sessão acabou. Entre de novo.',
  'local-only': 'Os anexos só funcionam neste computador por enquanto.',
}

const OFFLINE = 'Não foi possível falar com o servidor local dos anexos.'

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${ENDPOINT}${path}`, { ...init, credentials: 'same-origin' })
  } catch {
    throw new AttachmentStoreError(0, OFFLINE)
  }
  let data: { ok?: boolean; error?: string } & Record<string, unknown> = {}
  try {
    data = (await response.json()) as typeof data
  } catch {
    // Not JSON: the generic message below covers it.
  }
  if (!response.ok || data.ok !== true) {
    throw new AttachmentStoreError(
      response.status,
      MESSAGES[data.error ?? ''] ?? 'Não foi possível concluir. Tente de novo.',
    )
  }
  return data as T
}

const json = (body: unknown): RequestInit => ({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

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
  createdAt: string
  updatedAt: string | null
  archived: ApiArchivedStep | null
}

/** A text from the API, or null for a kind this app does not read from the API yet. */
function toStepText(api: ApiAttachment): StepText | null {
  if (api.kind !== 'text' || typeof api.text !== 'string') return null
  return {
    kind: 'text',
    id: api.id,
    miniTaskId: api.miniTaskId,
    text: api.text,
    createdAt: api.createdAt,
    ...(api.updatedAt ? { updatedAt: api.updatedAt } : {}),
    ...(api.archived ? { archived: { ...api.archived } } : {}),
  }
}

function toSavedText(api: ApiAttachment): StepText {
  const text = toStepText(api)
  if (!text) throw new AttachmentStoreError(0, 'Não foi possível concluir. Tente de novo.')
  return text
}

/** Calls the API, turning its errors into the same error the dev-server calls throw (the 401 is handled centrally). */
async function api<T>(path: string, options?: Parameters<typeof request>[1]): Promise<T> {
  try {
    return await request<T>(path, options)
  } catch (error) {
    if (error instanceof ApiError) throw new AttachmentStoreError(error.status, error.message)
    throw error
  }
}

/** Texts from the API and, with the dev server, photos and files from this computer. */
export async function listAttachments(): Promise<StepAttachment[]> {
  const [fromApi, local] = await Promise.all([
    api<ApiAttachment[]>('/attachments'),
    PHOTOS_AND_FILES_AVAILABLE ? call<{ attachments: StepAttachment[] }>('') : { attachments: [] },
  ])
  const texts = fromApi.flatMap((item) => toStepText(item) ?? [])
  // Texts once saved by the dev server are no longer read: texts live in the API now.
  return [...texts, ...local.attachments.filter((item) => item.kind !== 'text')]
}

export async function uploadPhoto(miniTaskId: string, file: File): Promise<TaskPhoto> {
  const { attachment } = await call<{ attachment: TaskPhoto }>(`/photos?miniTaskId=${encodeURIComponent(miniTaskId)}`, {
    method: 'POST',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file,
  })
  return attachment
}

export async function uploadFile(miniTaskId: string, file: File): Promise<StepFile> {
  const query = `miniTaskId=${encodeURIComponent(miniTaskId)}&name=${encodeURIComponent(file.name)}`
  const { attachment } = await call<{ attachment: StepFile }>(`/files?${query}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: file,
  })
  return attachment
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

/** A text goes to the API; a photo or a file to the dev server. */
export async function deleteAttachment(attachment: Pick<StepAttachment, 'id' | 'kind'>): Promise<void> {
  if (attachment.kind === 'text') {
    await api<void>(`/attachments/${encodeURIComponent(attachment.id)}`, { method: 'DELETE' })
    return
  }
  await call(`/${encodeURIComponent(attachment.id)}`, { method: 'DELETE' })
}

/** Address of a photo or file itself, for `<img src>`, `<audio src>` and downloads. */
export function attachmentFileUrl(attachmentId: string): string {
  return `${ENDPOINT}/${encodeURIComponent(attachmentId)}/file`
}

/** Address of a photo. */
export const photoUrl = attachmentFileUrl

/** The content of a photo or file, to put in a .zip or show in the viewer. */
export async function fetchAttachmentBlob(attachmentId: string): Promise<Blob> {
  let response: Response
  try {
    response = await fetch(attachmentFileUrl(attachmentId), { credentials: 'same-origin' })
  } catch {
    throw new AttachmentStoreError(0, OFFLINE)
  }
  if (!response.ok) throw new AttachmentStoreError(response.status, 'Um dos anexos não foi encontrado.')
  return response.blob()
}

/** The step was done and is being deleted: keep its photos and files with a copy of the step and task (dev server). */
export async function archiveStepAttachments(miniTaskId: string, archived: ArchivedStep): Promise<void> {
  await call(`/step/${encodeURIComponent(miniTaskId)}/archive`, { method: 'POST', ...json(archived) })
}

/** The step was not done and is being deleted: its photos and files go with it (dev server). */
export async function dropStepAttachments(miniTaskId: string): Promise<void> {
  await call(`/step/${encodeURIComponent(miniTaskId)}`, { method: 'DELETE' })
}
