import type { MainTask } from './mainTask'
import type { MiniTask } from './miniTask'
import { normalizeText } from './text'

// What a person attaches to a step (miniTask) to show how it was done: photos, texts and light files. A step can
// have many of each, and none is required. Attachments of done steps make the gallery.

interface AttachmentBase {
  id: string
  miniTaskId: string
  /** When it was sent (ISO). */
  createdAt: string
  /** Set when its step was done and then deleted: a copy of the step and task, so it stays in the gallery. */
  archived?: ArchivedStep
}

/** A photo of how the step was done. The API keeps it as a JPEG of at most 2048 px, with a thumbnail. */
export interface TaskPhoto extends AttachmentBase {
  kind: 'photo'
  contentType: string
  /** Size of the saved photo in pixels. */
  width: number
  height: number
}

/** Which version of a photo to load: the photo itself, or its thumbnail (at most 480 px) for small previews. */
export type PhotoSize = 'full' | 'thumb'

/** A text about the step: how it was done, what was learned, a link. */
export interface StepText extends AttachmentBase {
  kind: 'text'
  text: string
  /** When it was last edited (ISO), if it was. */
  updatedAt?: string
}

/** A document (PDF, text, document, sheet, slides). */
export interface StepFile extends AttachmentBase {
  kind: 'file'
  contentType: string
  /** The name the person gave the file. */
  name: string
  /** Size in bytes. */
  size: number
}

export type StepAttachment = TaskPhoto | StepText | StepFile
export type AttachmentKind = StepAttachment['kind']

/**
 * A copy of a done step and its MainTask, kept with its attachments when the step is deleted. Rule: attachments of
 * done steps stay in the gallery even after the task is deleted; those of steps not done go with the step.
 */
export interface ArchivedStep {
  stepText: string
  stepPosition: number
  mainTaskId: string
  mainTaskName: string
  mainTaskDescription: string
  mainTaskColor: string
  doneAt: string
}

/** An attachment in the gallery, with the step it belongs to and the MainTask of that step. */
export interface GalleryEntry {
  attachment: StepAttachment
  miniTask: MiniTask
  mainTask: MainTask
  /** True when the step (or its task) was deleted: `miniTask` and `mainTask` are rebuilt from the archived copy. */
  archived: boolean
}

/** Largest photo the app sends. The API refuses more than this. */
export const MAX_PHOTO_BYTES = 20 * 1024 * 1024
/** Largest file the app sends. The API refuses more than this. */
export const MAX_FILE_BYTES = 10 * 1024 * 1024
export const MAX_TEXT_LENGTH = 5000

/** What the "Arquivo" picker accepts. The API checks each one again by its first bytes (`StepFileValidator`). */
export const FILE_EXTENSIONS = ['pdf', 'txt', 'md', 'csv', 'docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp'] as const
export const FILE_ACCEPT = FILE_EXTENSIONS.map((extension) => `.${extension}`).join(',')

export function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : ''
}

export function isAcceptedFile(name: string): boolean {
  return (FILE_EXTENSIONS as readonly string[]).includes(extensionOf(name))
}

/** Kind of a file, for its icon and how the viewer shows it. */
export type FileFamily = 'pdf' | 'text' | 'document' | 'sheet' | 'slides'

export function fileFamilyOf(name: string): FileFamily {
  const extension = extensionOf(name)
  if (extension === 'pdf') return 'pdf'
  if (['txt', 'md', 'csv'].includes(extension)) return extension === 'csv' ? 'sheet' : 'text'
  if (['xlsx', 'ods'].includes(extension)) return 'sheet'
  if (['pptx', 'odp'].includes(extension)) return 'slides'
  return 'document'
}

/** "PDF", "Planilha"… for a file name. */
export const FAMILY_LABELS: Record<FileFamily, string> = {
  pdf: 'PDF',
  text: 'Texto',
  document: 'Documento',
  sheet: 'Planilha',
  slides: 'Apresentação',
}

/** Text files the viewer can show as text. */
export function isPlainTextFile(name: string): boolean {
  return ['txt', 'md', 'csv'].includes(extensionOf(name))
}

/** "820 KB", "2,4 MB". */
export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
}

export const KIND_LABELS: Record<AttachmentKind, { one: string; many: string }> = {
  photo: { one: 'foto', many: 'fotos' },
  text: { one: 'texto', many: 'textos' },
  file: { one: 'arquivo', many: 'arquivos' },
}

/** "1 registro", "3 registros". */
export function countLabel(count: number): string {
  return count === 1 ? '1 registro' : `${count} registros`
}

/** The copy to keep with the attachments of a done step that is being deleted. */
export function archivedStepOf(miniTask: MiniTask, mainTask: MainTask): ArchivedStep {
  return {
    stepText: miniTask.text,
    stepPosition: miniTask.position,
    mainTaskId: mainTask.id,
    mainTaskName: mainTask.name,
    mainTaskDescription: mainTask.description,
    mainTaskColor: mainTask.color,
    doneAt: miniTask.doneAt ?? new Date().toISOString(),
  }
}

/** The step and task of an archived attachment, rebuilt so the gallery can show it like any other. */
function fromArchive(attachment: StepAttachment, archived: ArchivedStep): GalleryEntry {
  return {
    attachment,
    archived: true,
    miniTask: {
      id: attachment.miniTaskId,
      mainTaskId: archived.mainTaskId,
      text: archived.stepText,
      position: archived.stepPosition,
      done: true,
      doneAt: archived.doneAt,
      inProgress: false,
      createdAt: archived.doneAt,
    },
    mainTask: {
      id: archived.mainTaskId,
      name: archived.mainTaskName,
      description: archived.mainTaskDescription,
      effort: 'medium',
      color: archived.mainTaskColor,
      createdAt: archived.doneAt,
    },
  }
}

const IMAGE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
}

/**
 * The gallery: what was attached to the steps that are done, newest done first, plus the archived attachments of
 * done steps that were deleted. Attachments of a step that is not done yet wait outside the gallery.
 */
export function galleryEntries(
  attachments: StepAttachment[],
  miniTasks: MiniTask[],
  getMainTask: (id: string) => MainTask | undefined,
): GalleryEntry[] {
  const miniTasksById = new Map(miniTasks.map((miniTask) => [miniTask.id, miniTask]))
  const entries = attachments.flatMap((attachment): GalleryEntry[] => {
    const miniTask = miniTasksById.get(attachment.miniTaskId)
    if (!miniTask) return attachment.archived ? [fromArchive(attachment, attachment.archived)] : []
    if (!miniTask.done) return []
    const mainTask = getMainTask(miniTask.mainTaskId)
    return mainTask ? [{ attachment, miniTask, mainTask, archived: false }] : []
  })
  return entries.sort(
    (a, b) =>
      doneTimeOf(b).localeCompare(doneTimeOf(a)) || b.attachment.createdAt.localeCompare(a.attachment.createdAt),
  )
}

function doneTimeOf(entry: GalleryEntry): string {
  return entry.miniTask.doneAt ?? entry.attachment.createdAt
}

/** The carousel of an entry: the gallery entries of the same MainTask, in step order. */
export function carouselOf(entries: GalleryEntry[], mainTaskId: string): GalleryEntry[] {
  return entries
    .filter((entry) => entry.mainTask.id === mainTaskId)
    .sort(
      (a, b) =>
        a.miniTask.position - b.miniTask.position || a.attachment.createdAt.localeCompare(b.attachment.createdAt),
    )
}

/** `dd/MM/yyyy` of an ISO date-time, in local time. */
export function formatDay(iso: string): string {
  const date = new Date(iso)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`
}

function slugOf(text: string, fallback: string): string {
  return (
    normalizeText(text)
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || fallback
  )
}

/**
 * Name of the downloaded file. Photo and text: `tarefinhas-<step>-<yyyy-mm-dd>.<ext>` (a text goes as .txt). A file
 * keeps the name the person gave it.
 */
export function downloadNameOf(entry: GalleryEntry): string {
  const { attachment } = entry
  if (attachment.kind === 'file') return attachment.name
  const day = formatDay(entry.miniTask.doneAt ?? attachment.createdAt).split('/').reverse().join('-')
  const extension = attachment.kind === 'text' ? 'txt' : (IMAGE_EXTENSIONS[attachment.contentType] ?? 'jpg')
  return `tarefinhas-${slugOf(entry.miniTask.text, 'passo')}-${day}.${extension}`
}

/** Date presets of the gallery. `range` uses `from` and `to`. */
export type GalleryPeriod = 'all' | 'last7' | 'thisMonth' | 'range'

export type GallerySort = 'newest' | 'oldest' | 'byTask'

export interface GalleryFilters {
  /** Words to find in the step, the MainTask, a text or a file name. Accents and case do not matter. */
  query: string
  period: GalleryPeriod
  /** `YYYY-MM-DD`, both ends included. Only with `period: 'range'`. Empty means open. */
  from: string
  to: string
  /** Only photos, texts or files. */
  kind: AttachmentKind | 'all'
}

export const EMPTY_FILTERS: GalleryFilters = { query: '', period: 'all', from: '', to: '', kind: 'all' }

export function hasFilters(filters: GalleryFilters): boolean {
  return filters.query.trim() !== '' || filters.period !== 'all' || filters.kind !== 'all'
}

/** `YYYY-MM-DD` of a date, in local time. */
function dayKeyOf(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** The day the entry counts for: the day its step was done. */
export function entryDayKey(entry: GalleryEntry): string {
  return dayKeyOf(new Date(entry.miniTask.doneAt ?? entry.attachment.createdAt))
}

/** The words of an attachment that the search looks at (a text's content, a file's name). */
function ownWordsOf(attachment: StepAttachment): string {
  if (attachment.kind === 'text') return attachment.text
  if (attachment.kind === 'file') return attachment.name
  return ''
}

/** The entries that match every filter. `today` is a parameter so the rule can be tested. */
export function filterGallery(entries: GalleryEntry[], filters: GalleryFilters, today = new Date()): GalleryEntry[] {
  const words = normalizeText(filters.query).split(/\s+/).filter(Boolean)
  let from = ''
  let to = ''
  if (filters.period === 'last7') {
    const start = new Date(today)
    start.setDate(start.getDate() - 6)
    from = dayKeyOf(start)
    to = dayKeyOf(today)
  } else if (filters.period === 'thisMonth') {
    from = dayKeyOf(new Date(today.getFullYear(), today.getMonth(), 1))
    to = dayKeyOf(new Date(today.getFullYear(), today.getMonth() + 1, 0))
  } else if (filters.period === 'range') {
    from = filters.from
    to = filters.to
  }

  return entries.filter((entry) => {
    if (filters.kind !== 'all' && entry.attachment.kind !== filters.kind) return false
    const day = entryDayKey(entry)
    if (from !== '' && day < from) return false
    if (to !== '' && day > to) return false
    if (words.length === 0) return true
    const haystack = normalizeText(
      `${entry.miniTask.text} ${entry.mainTask.name} ${entry.mainTask.description} ${ownWordsOf(entry.attachment)}`,
    )
    return words.every((word) => haystack.includes(word))
  })
}

/** Newest done first (as `galleryEntries`), oldest first, or grouped by MainTask (by name, then step order). */
export function sortGallery(entries: GalleryEntry[], sort: GallerySort): GalleryEntry[] {
  if (sort === 'newest') return entries
  if (sort === 'oldest') return [...entries].reverse()
  return [...entries].sort(
    (a, b) =>
      a.mainTask.name.localeCompare(b.mainTask.name, 'pt-BR') ||
      a.mainTask.id.localeCompare(b.mainTask.id) ||
      a.miniTask.position - b.miniTask.position ||
      a.attachment.createdAt.localeCompare(b.attachment.createdAt),
  )
}

/** Steps that are done but have nothing attached yet, newest done first. */
export function stepsWithoutRecords(
  miniTasks: MiniTask[],
  attachments: StepAttachment[],
  getMainTask: (id: string) => MainTask | undefined,
): { miniTask: MiniTask; mainTask: MainTask }[] {
  const withRecord = new Set(attachments.map((attachment) => attachment.miniTaskId))
  return miniTasks
    .filter((miniTask) => miniTask.done && !withRecord.has(miniTask.id))
    .flatMap((miniTask) => {
      const mainTask = getMainTask(miniTask.mainTaskId)
      return mainTask ? [{ miniTask, mainTask }] : []
    })
    .sort((a, b) => (b.miniTask.doneAt ?? '').localeCompare(a.miniTask.doneAt ?? ''))
}

/** Name of a .zip download: `tarefinhas-<what>-<yyyy-mm-dd>.zip`. */
export function zipNameOf(what: string, today = new Date()): string {
  return `tarefinhas-${slugOf(what, 'registros')}-${dayKeyOf(today)}.zip`
}
