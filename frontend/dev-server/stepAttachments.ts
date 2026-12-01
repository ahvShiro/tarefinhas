import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import path from 'node:path'
import type { Plugin } from 'vite'
import { isLocalRequest, readBody, sendJson } from './localRequest.ts'

// Development only, for now: the backend has no routes for this yet. What a person attaches to a step (photos,
// texts and light files) is kept on this computer, in `local-photos/<account id>/` (outside Git; the folder keeps
// its first name so the photos sent before stay), with an `index.json` that links each item to its miniTask. Texts
// live in the index; photos and files are files next to it. The account comes from the login cookie, checked with
// the API (`GET /users/me`), so each person sees only their own. The production build has none of this.

const ENDPOINT = '/__local/attachments'
const STORAGE_DIR = 'local-photos'
const MAX_PHOTO_BYTES = 20 * 1024 * 1024
const MAX_FILE_BYTES = 10 * 1024 * 1024
const MAX_TEXT_LENGTH = 5000
const MAX_NAME_LENGTH = 120
const TOKEN_COOKIE = 'tarefinhas_token'
const ACCOUNT_CACHE_MS = 60_000
const ID_PATTERN = /^[A-Za-z0-9-]{1,64}$/

/**
 * A copy of the step and its MainTask, kept with what was attached to a done step when the step is deleted, so the
 * gallery still shows it (rule: attachments of done steps stay; those of steps not done go with the step).
 */
interface ArchivedStep {
  stepText: string
  stepPosition: number
  mainTaskId: string
  mainTaskName: string
  mainTaskDescription: string
  mainTaskColor: string
  doneAt: string
}

type Kind = 'photo' | 'text' | 'file'

/** One item, as stored. Records written before texts and files existed have no `kind`: they are photos. */
interface AttachmentRecord {
  id: string
  miniTaskId: string
  kind?: Kind
  createdAt: string
  archived?: ArchivedStep
  /** Photo and file: the type, and the name of the file on disk. */
  contentType?: string
  fileName?: string
  /** File: the name the person gave it, and its size in bytes. */
  name?: string
  size?: number
  /** Text: the text, and when it was last changed. */
  text?: string
  updatedAt?: string
}

/** What the app gets: the record without the file name on disk. */
function publicAttachment(record: AttachmentRecord) {
  const kind = record.kind ?? 'photo'
  const base = {
    id: record.id,
    miniTaskId: record.miniTaskId,
    kind,
    createdAt: record.createdAt,
    ...(record.archived ? { archived: record.archived } : {}),
  }
  if (kind === 'text') return { ...base, text: record.text ?? '', ...(record.updatedAt ? { updatedAt: record.updatedAt } : {}) }
  if (kind === 'file') return { ...base, contentType: record.contentType, name: record.name, size: record.size }
  return { ...base, contentType: record.contentType }
}

const COLOR_PATTERN = /^#[0-9a-fA-F]{3,8}$/

/** The archived copy, checked field by field. Null when something is missing or too long. */
function parseArchivedStep(data: unknown): ArchivedStep | null {
  if (typeof data !== 'object' || data === null) return null
  const value = data as Record<string, unknown>
  const text = (key: string, max: number) =>
    typeof value[key] === 'string' && (value[key] as string).length <= max ? (value[key] as string) : null
  const stepText = text('stepText', 500)
  const mainTaskId = text('mainTaskId', 64)
  const mainTaskName = text('mainTaskName', 500)
  const mainTaskDescription = text('mainTaskDescription', 5000)
  const mainTaskColor = text('mainTaskColor', 16)
  const doneAt = text('doneAt', 40)
  const stepPosition = value.stepPosition
  if (stepText === null || mainTaskId === null || !ID_PATTERN.test(mainTaskId) || mainTaskName === null) return null
  if (mainTaskDescription === null || mainTaskColor === null || !COLOR_PATTERN.test(mainTaskColor)) return null
  if (doneAt === null || Number.isNaN(Date.parse(doneAt))) return null
  if (typeof stepPosition !== 'number' || !Number.isInteger(stepPosition) || stepPosition < 0) return null
  return { stepText, stepPosition, mainTaskId, mainTaskName, mainTaskDescription, mainTaskColor, doneAt }
}

const IMAGE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
}

/** The image type read from the first bytes, so a file that only claims to be an image is refused. */
function sniffImageType(bytes: Buffer): string | null {
  if (bytes.length < 12) return null
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
  if (bytes.subarray(0, 4).toString('latin1') === 'GIF8') return 'image/gif'
  if (bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP') {
    return 'image/webp'
  }
  return null
}

const starts = (bytes: Buffer, text: string, offset = 0) =>
  bytes.length >= offset + text.length && bytes.subarray(offset, offset + text.length).toString('latin1') === text

/** Plain text: valid UTF-8 and no NUL byte (a binary file renamed to .txt is refused). */
function isText(bytes: Buffer): boolean {
  if (bytes.includes(0)) return false
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    return true
  } catch {
    return false
  }
}

const isZip = (bytes: Buffer) => starts(bytes, 'PK\u0003\u0004')

/**
 * The light files a step accepts, by extension, each with the check of its first bytes. Nothing that runs code
 * when opened (HTML, SVG, scripts, programs) and no Office files with macros. The file always goes back as a
 * download, never as a page.
 */
const FILE_TYPES: Record<string, { contentType: string; check: (bytes: Buffer) => boolean }> = {
  pdf: { contentType: 'application/pdf', check: (bytes) => starts(bytes, '%PDF-') },
  txt: { contentType: 'text/plain; charset=utf-8', check: isText },
  md: { contentType: 'text/markdown; charset=utf-8', check: isText },
  csv: { contentType: 'text/csv; charset=utf-8', check: isText },
  docx: { contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', check: isZip },
  xlsx: { contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', check: isZip },
  pptx: { contentType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', check: isZip },
  odt: { contentType: 'application/vnd.oasis.opendocument.text', check: isZip },
  ods: { contentType: 'application/vnd.oasis.opendocument.spreadsheet', check: isZip },
  odp: { contentType: 'application/vnd.oasis.opendocument.presentation', check: isZip },
  mp3: {
    contentType: 'audio/mpeg',
    check: (bytes) => starts(bytes, 'ID3') || (bytes.length > 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0),
  },
  m4a: { contentType: 'audio/mp4', check: (bytes) => starts(bytes, 'ftyp', 4) },
  ogg: { contentType: 'audio/ogg', check: (bytes) => starts(bytes, 'OggS') },
  wav: { contentType: 'audio/wav', check: (bytes) => starts(bytes, 'RIFF') && starts(bytes, 'WAVE', 8) },
}

/** The name the person gave the file, without folders or control characters, and not too long. */
function cleanFileName(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? ''
  // eslint-disable-next-line no-control-regex
  const cleaned = base.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, '').trim()
  if (cleaned.length <= MAX_NAME_LENGTH) return cleaned
  const dot = cleaned.lastIndexOf('.')
  const extension = dot > 0 ? cleaned.slice(dot) : ''
  return cleaned.slice(0, MAX_NAME_LENGTH - extension.length) + extension
}

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : ''
}

function readCookie(request: IncomingMessage, name: string): string | null {
  for (const part of (request.headers.cookie ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) return rest.join('=') || null
  }
  return null
}

/** A JSON body of at most `maxBytes`, or the reason it was refused. */
async function readJson(request: IncomingMessage, maxBytes: number): Promise<{ data: unknown } | { error: [number, string] }> {
  if (!(request.headers['content-type'] ?? '').startsWith('application/json')) return { error: [415, 'json-only'] }
  const raw = await readBody(request, maxBytes)
  if (raw === null) return { error: [413, 'too-large'] }
  try {
    return { data: JSON.parse(raw.toString('utf-8')) as unknown }
  } catch {
    return { error: [400, 'invalid-json'] }
  }
}

/** The text of a body `{ text }`: trimmed, not blank and not too long. */
function textOf(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return null
  const text = (data as Record<string, unknown>).text
  if (typeof text !== 'string') return null
  const cleaned = text.trim()
  return cleaned === '' || cleaned.length > MAX_TEXT_LENGTH ? null : cleaned
}

export function stepAttachments(): Plugin {
  return {
    name: 'tarefinhas:step-attachments',
    apply: 'serve',
    configureServer(server) {
      const root = path.resolve(server.config.root, STORAGE_DIR)
      const apiUrl = (server.config.env.VITE_API_URL ?? 'http://localhost:8080').replace(/\/+$/, '')
      const accounts = new Map<string, { id: string; until: number }>()
      // Writes to an account's index run one after the other.
      const queues = new Map<string, Promise<unknown>>()

      /** The id of the account that is signed in, or null. */
      async function accountOf(request: IncomingMessage): Promise<string | null> {
        const token = readCookie(request, TOKEN_COOKIE)
        if (token === null) return null
        const cached = accounts.get(token)
        if (cached && cached.until > Date.now()) return cached.id
        const answer = await fetch(`${apiUrl}/users/me`, { headers: { Cookie: `${TOKEN_COOKIE}=${token}` } })
        if (!answer.ok) return null
        const { id } = (await answer.json()) as { id?: unknown }
        if (typeof id !== 'string' || !ID_PATTERN.test(id)) return null
        accounts.set(token, { id, until: Date.now() + ACCOUNT_CACHE_MS })
        return id
      }

      const folderOf = (accountId: string) => path.join(root, accountId)
      const indexOf = (accountId: string) => path.join(folderOf(accountId), 'index.json')

      async function readIndex(accountId: string): Promise<AttachmentRecord[]> {
        try {
          const data: unknown = JSON.parse(await readFile(indexOf(accountId), 'utf-8'))
          return Array.isArray(data) ? (data as AttachmentRecord[]) : []
        } catch {
          return []
        }
      }

      /** Changes the index of an account, one change at a time, and writes it through a temporary file. */
      function changeIndex<T>(
        accountId: string,
        change: (records: AttachmentRecord[]) => Promise<[AttachmentRecord[], T]>,
      ) {
        const run = (queues.get(accountId) ?? Promise.resolve()).then(async () => {
          const [next, result] = await change(await readIndex(accountId))
          await mkdir(folderOf(accountId), { recursive: true })
          const temporary = `${indexOf(accountId)}.tmp`
          await writeFile(temporary, `${JSON.stringify(next, null, 2)}\n`, 'utf-8')
          await rename(temporary, indexOf(accountId))
          return result
        })
        queues.set(accountId, run.catch(() => {}))
        return run
      }

      /** Deletes the file on disk of a photo or file (a text has none). */
      async function removeFileOf(accountId: string, record: AttachmentRecord) {
        if (record.fileName) await rm(path.join(folderOf(accountId), record.fileName), { force: true })
      }

      async function handle(request: IncomingMessage, response: ServerResponse) {
        if (!isLocalRequest(request)) return sendJson(response, 403, { ok: false, error: 'local-only' })
        const accountId = await accountOf(request)
        if (accountId === null) return sendJson(response, 401, { ok: false, error: 'signed-out' })

        const url = new URL(request.url ?? '/', 'http://localhost')
        const parts = url.pathname.split('/').filter(Boolean)

        // GET / : everything attached by this account.
        if (parts.length === 0 && request.method === 'GET') {
          const records = await readIndex(accountId)
          return sendJson(response, 200, { ok: true, attachments: records.map(publicAttachment) })
        }

        // POST /photos?miniTaskId=… : the body is the image.
        if (parts.length === 1 && parts[0] === 'photos' && request.method === 'POST') {
          const miniTaskId = url.searchParams.get('miniTaskId') ?? ''
          if (!ID_PATTERN.test(miniTaskId)) return sendJson(response, 400, { ok: false, error: 'invalid-mini-task' })
          const bytes = await readBody(request, MAX_PHOTO_BYTES)
          if (bytes === null) return sendJson(response, 413, { ok: false, error: 'too-large' })
          const contentType = sniffImageType(bytes)
          if (contentType === null) return sendJson(response, 415, { ok: false, error: 'not-an-image' })

          const id = randomUUID()
          const record: AttachmentRecord = {
            id,
            miniTaskId,
            kind: 'photo',
            contentType,
            fileName: `${id}.${IMAGE_EXTENSIONS[contentType]}`,
            createdAt: new Date().toISOString(),
          }
          await mkdir(folderOf(accountId), { recursive: true })
          await writeFile(path.join(folderOf(accountId), record.fileName!), bytes)
          await changeIndex(accountId, async (records) => [[...records, record], undefined])
          return sendJson(response, 201, { ok: true, attachment: publicAttachment(record) })
        }

        // POST /files?miniTaskId=…&name=… : the body is the file. Checked by its extension and its first bytes.
        if (parts.length === 1 && parts[0] === 'files' && request.method === 'POST') {
          const miniTaskId = url.searchParams.get('miniTaskId') ?? ''
          if (!ID_PATTERN.test(miniTaskId)) return sendJson(response, 400, { ok: false, error: 'invalid-mini-task' })
          const name = cleanFileName(url.searchParams.get('name') ?? '')
          const extension = extensionOf(name)
          const type = FILE_TYPES[extension]
          if (name === '' || !type) return sendJson(response, 415, { ok: false, error: 'file-type' })
          const bytes = await readBody(request, MAX_FILE_BYTES)
          if (bytes === null) return sendJson(response, 413, { ok: false, error: 'file-too-large' })
          if (bytes.length === 0) return sendJson(response, 400, { ok: false, error: 'empty-file' })
          if (!type.check(bytes)) return sendJson(response, 415, { ok: false, error: 'file-content' })

          const id = randomUUID()
          const record: AttachmentRecord = {
            id,
            miniTaskId,
            kind: 'file',
            contentType: type.contentType,
            fileName: `${id}.${extension}`,
            name,
            size: bytes.length,
            createdAt: new Date().toISOString(),
          }
          await mkdir(folderOf(accountId), { recursive: true })
          await writeFile(path.join(folderOf(accountId), record.fileName!), bytes)
          await changeIndex(accountId, async (records) => [[...records, record], undefined])
          return sendJson(response, 201, { ok: true, attachment: publicAttachment(record) })
        }

        // POST /texts : { miniTaskId, text }.
        if (parts.length === 1 && parts[0] === 'texts' && request.method === 'POST') {
          const body = await readJson(request, 64 * 1024)
          if ('error' in body) return sendJson(response, body.error[0], { ok: false, error: body.error[1] })
          const miniTaskId = (body.data as { miniTaskId?: unknown } | null)?.miniTaskId
          if (typeof miniTaskId !== 'string' || !ID_PATTERN.test(miniTaskId)) {
            return sendJson(response, 400, { ok: false, error: 'invalid-mini-task' })
          }
          const text = textOf(body.data)
          if (text === null) return sendJson(response, 400, { ok: false, error: 'invalid-text' })
          const record: AttachmentRecord = {
            id: randomUUID(),
            miniTaskId,
            kind: 'text',
            text,
            createdAt: new Date().toISOString(),
          }
          await changeIndex(accountId, async (records) => [[...records, record], undefined])
          return sendJson(response, 201, { ok: true, attachment: publicAttachment(record) })
        }

        // /step/<miniTaskId>/archive and /step/<miniTaskId>: what happens to a step's attachments when the step goes.
        if (parts[0] === 'step' && parts.length >= 2) {
          const miniTaskId = parts[1]
          if (!ID_PATTERN.test(miniTaskId)) return sendJson(response, 404, { ok: false, error: 'not-found' })

          // POST /step/<id>/archive : the step was done; keep its attachments with a copy of the step and task.
          if (parts.length === 3 && parts[2] === 'archive' && request.method === 'POST') {
            const body = await readJson(request, 16 * 1024)
            if ('error' in body) return sendJson(response, body.error[0], { ok: false, error: body.error[1] })
            const archived = parseArchivedStep(body.data)
            if (archived === null) return sendJson(response, 400, { ok: false, error: 'invalid-archive' })
            const count = await changeIndex(accountId, async (records) => {
              let changed = 0
              const next = records.map((record) => {
                if (record.miniTaskId !== miniTaskId) return record
                changed += 1
                return { ...record, archived }
              })
              return [next, changed]
            })
            return sendJson(response, 200, { ok: true, archived: count })
          }

          // DELETE /step/<id> : the step was not done; its attachments go with it.
          if (parts.length === 2 && request.method === 'DELETE') {
            const removed = await changeIndex(accountId, async (records) => [
              records.filter((record) => record.miniTaskId !== miniTaskId),
              records.filter((record) => record.miniTaskId === miniTaskId),
            ])
            await Promise.all(removed.map((record) => removeFileOf(accountId, record)))
            return sendJson(response, 200, { ok: true, deleted: removed.length })
          }

          return sendJson(response, 405, { ok: false, error: 'method-not-allowed' })
        }

        const id = parts[0]
        if (!ID_PATTERN.test(id)) return sendJson(response, 404, { ok: false, error: 'not-found' })

        // GET /<id>/file : the photo or the file itself.
        if (parts.length === 2 && parts[1] === 'file' && request.method === 'GET') {
          const record = (await readIndex(accountId)).find((candidate) => candidate.id === id)
          if (!record?.fileName || !record.contentType) return sendJson(response, 404, { ok: false, error: 'not-found' })
          const bytes = await readFile(path.join(folderOf(accountId), record.fileName))
          response.statusCode = 200
          response.setHeader('Content-Type', record.contentType)
          response.setHeader('X-Content-Type-Options', 'nosniff')
          response.setHeader('Cache-Control', 'private, max-age=31536000, immutable')
          if (record.kind === 'file') {
            // Never shown as a page: it downloads, and even if opened it cannot run scripts.
            const name = record.name ?? record.fileName
            const ascii = name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_')
            response.setHeader('Content-Disposition', `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`)
            response.setHeader('Content-Security-Policy', 'sandbox; default-src none')
          }
          return response.end(bytes)
        }

        // PUT /<id>/text : { text }. Only for texts.
        if (parts.length === 2 && parts[1] === 'text' && request.method === 'PUT') {
          const body = await readJson(request, 64 * 1024)
          if ('error' in body) return sendJson(response, body.error[0], { ok: false, error: body.error[1] })
          const text = textOf(body.data)
          if (text === null) return sendJson(response, 400, { ok: false, error: 'invalid-text' })
          const updated = await changeIndex(accountId, async (records) => {
            let found: AttachmentRecord | undefined
            const next = records.map((record) => {
              if (record.id !== id || record.kind !== 'text') return record
              found = { ...record, text, updatedAt: new Date().toISOString() }
              return found
            })
            return [next, found]
          })
          if (!updated) return sendJson(response, 404, { ok: false, error: 'not-found' })
          return sendJson(response, 200, { ok: true, attachment: publicAttachment(updated) })
        }

        // DELETE /<id>
        if (parts.length === 1 && request.method === 'DELETE') {
          const removed = await changeIndex(accountId, async (records) => {
            const record = records.find((candidate) => candidate.id === id)
            return [records.filter((candidate) => candidate.id !== id), record]
          })
          if (!removed) return sendJson(response, 404, { ok: false, error: 'not-found' })
          await removeFileOf(accountId, removed)
          return sendJson(response, 200, { ok: true })
        }

        return sendJson(response, 405, { ok: false, error: 'method-not-allowed' })
      }

      server.middlewares.use(ENDPOINT, (request, response) => {
        handle(request, response).catch((error: unknown) => {
          server.config.logger.error(`[step-attachments] ${String(error)}`)
          if (!response.writableEnded) sendJson(response, 500, { ok: false, error: 'failed' })
        })
      })
    },
  }
}
