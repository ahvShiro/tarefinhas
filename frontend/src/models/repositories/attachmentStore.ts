import type { ArchivedStep, StepAttachment, StepFile, StepText, TaskPhoto } from '../stepAttachment'

// For now what is attached to the steps (photos, texts, files) lives on this computer, saved by the dev server
// (`dev-server/stepAttachments.ts`). The account is the one in the login cookie. When the backend gets routes for
// this, only this file changes.

const ENDPOINT = '/__local/attachments'

/** Attachments work only with the dev server (`npm run dev`). The production build has no endpoint for them yet. */
export const ATTACHMENTS_AVAILABLE = import.meta.env.DEV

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
  'invalid-text': 'O texto está vazio ou passa de 5.000 caracteres.',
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

export async function listAttachments(): Promise<StepAttachment[]> {
  const { attachments } = await call<{ attachments: StepAttachment[] }>('')
  return attachments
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
  const { attachment } = await call<{ attachment: StepText }>('/texts', { method: 'POST', ...json({ miniTaskId, text }) })
  return attachment
}

export async function updateText(textId: string, text: string): Promise<StepText> {
  const { attachment } = await call<{ attachment: StepText }>(`/${encodeURIComponent(textId)}/text`, {
    method: 'PUT',
    ...json({ text }),
  })
  return attachment
}

export async function deleteAttachment(attachmentId: string): Promise<void> {
  await call(`/${encodeURIComponent(attachmentId)}`, { method: 'DELETE' })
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

/** The step was done and is being deleted: keep its attachments with a copy of the step and task. */
export async function archiveStepAttachments(miniTaskId: string, archived: ArchivedStep): Promise<void> {
  await call(`/step/${encodeURIComponent(miniTaskId)}/archive`, { method: 'POST', ...json(archived) })
}

/** The step was not done and is being deleted: its attachments go with it. */
export async function dropStepAttachments(miniTaskId: string): Promise<void> {
  await call(`/step/${encodeURIComponent(miniTaskId)}`, { method: 'DELETE' })
}
