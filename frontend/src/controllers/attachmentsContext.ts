import { createContext } from 'react'
import type { MainTask } from '@/models/mainTask'
import type { MiniTask } from '@/models/miniTask'
import type { StepAttachment, StepFile, StepText, TaskPhoto } from '@/models/stepAttachment'

export type AttachmentResult = { ok: true } | { ok: false; message: string }

export interface AttachmentsContextValue {
  /** False in the production build: photos and files need the dev server for now. Texts work everywhere. */
  photosAndFilesAvailable: boolean
  loading: boolean
  /** Why the attachments did not load, or null. */
  loadError: string | null
  /** Everything attached, of every kind. */
  attachments: StepAttachment[]
  photos: TaskPhoto[]
  /** What is attached to a step, oldest first. */
  attachmentsOf(miniTaskId: string): StepAttachment[]
  photosOf(miniTaskId: string): TaskPhoto[]
  textsOf(miniTaskId: string): StepText[]
  filesOf(miniTaskId: string): StepFile[]
  /** Sends the images, one by one. Stops at the first one that fails and says why. */
  uploadPhotos(miniTaskId: string, files: File[]): Promise<AttachmentResult>
  /** Sends the light files, one by one. Stops at the first one that fails and says why. */
  uploadFiles(miniTaskId: string, files: File[]): Promise<AttachmentResult>
  addText(miniTaskId: string, text: string): Promise<AttachmentResult>
  editText(textId: string, text: string): Promise<AttachmentResult>
  deleteAttachment(attachmentId: string): Promise<AttachmentResult>
  /** Deletes one by one. Stops at the first one that fails; the ones before it stay deleted. */
  deleteAttachments(attachmentIds: string[]): Promise<AttachmentResult>
  /**
   * Call before deleting steps (or a whole task). Attachments of done steps stay in the gallery with a copy of the
   * step and task; those of steps not done are deleted with them. The API does this for texts by itself; here only
   * photos and files go to the dev server, and the list on screen changes for all kinds.
   */
  settleDeletedSteps(steps: { miniTask: MiniTask; mainTask: MainTask }[]): Promise<AttachmentResult>
  /** Downloads the attachments in one .zip file, each with its own name (a text goes as a .txt). */
  downloadAttachments(files: AttachmentDownload[], zipName: string): Promise<AttachmentResult>
}

export interface AttachmentDownload {
  attachment: StepAttachment
  /** Name inside the .zip. */
  fileName: string
  /** Date of the file inside the .zip (the day the step was done). */
  date: Date
}

export const AttachmentsContext = createContext<AttachmentsContextValue | null>(null)
