import { useRef, useState, type ChangeEvent, type RefObject } from 'react'
import { DropdownMenu } from 'radix-ui'
import {
  ChevronDownIcon,
  DownloadIcon,
  FilePlusIcon,
  ImagePlusIcon,
  Loader2Icon,
  PaperclipIcon,
  PencilIcon,
  StickyNoteIcon,
  XIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAttachments } from '@/controllers/useAttachments'
import { attachmentFileUrl, photoUrl } from '@/models/repositories/attachmentStore'
import { LinkifiedText } from './LinkifiedText'
import { FILE_ACCEPT, formatSize, type StepText } from '@/models/stepAttachment'
import { FileTypeIcon } from './attachmentIcons'
import { PhotoLightbox } from './PhotoLightbox'
import { TextEditorDialog } from './TextEditorDialog'
import type { StepAttachmentsState } from './useStepAttachments'

const PHOTO_ACCEPT = 'image/jpeg,image/png,image/gif,image/webp'

const ITEM_CLASS =
  'flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-disabled:opacity-50 [&_svg]:size-4'

const CONTENT_CLASS =
  'z-50 min-w-52 rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10'

/** A hidden file picker; `onFiles` gets what was picked. */
function HiddenPicker({
  inputRef,
  accept,
  onFiles,
}: {
  inputRef: RefObject<HTMLInputElement | null>
  accept: string
  onFiles: (files: File[]) => void
}) {
  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    onFiles(files)
  }
  return <input ref={inputRef} type="file" accept={accept} multiple hidden onChange={handleChange} />
}

/**
 * "Anexar": a photo, a text or a light file (PDF, document, sheet, short audio). `compact` shows only the icon
 * (narrow lists).
 */
export function AttachButton({ state, compact = false }: { state: StepAttachmentsState; compact?: boolean }) {
  const photoInput = useRef<HTMLInputElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const [writing, setWriting] = useState(false)
  const allKinds = state.photosAndFilesAvailable

  return (
    <>
      <HiddenPicker inputRef={photoInput} accept={PHOTO_ACCEPT} onFiles={(files) => void state.sendPhotos(files)} />
      <HiddenPicker inputRef={fileInput} accept={FILE_ACCEPT} onFiles={(files) => void state.sendFiles(files)} />
      {/* Not modal: a dialog opens from it ("Texto"), and a modal menu would leave the page without clicks. */}
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger asChild>
          <Button
            variant={compact ? 'ghost' : 'outline'}
            size={compact ? 'icon-sm' : 'sm'}
            disabled={state.sending || state.loading}
            aria-label={compact ? `Anexar ao passo “${state.miniTask.text}”` : undefined}
            title={compact ? (state.sending ? 'Enviando…' : allKinds ? 'Anexar foto, texto ou arquivo' : 'Anexar texto') : undefined}
          >
            {state.sending ? <Loader2Icon className="animate-spin" /> : <PaperclipIcon />}
            {!compact && (state.sending ? 'Enviando…' : 'Anexar')}
            {!compact && !state.sending && <ChevronDownIcon className="-ml-0.5 opacity-60" />}
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content className={CONTENT_CLASS} align="end" sideOffset={4}>
            {allKinds && (
              <DropdownMenu.Item className={ITEM_CLASS} onSelect={() => photoInput.current?.click()}>
                <ImagePlusIcon />
                Foto
              </DropdownMenu.Item>
            )}
            <DropdownMenu.Item className={ITEM_CLASS} onSelect={() => setWriting(true)}>
              <StickyNoteIcon />
              Texto
            </DropdownMenu.Item>
            {allKinds && (
              <DropdownMenu.Item className={ITEM_CLASS} onSelect={() => fileInput.current?.click()}>
                <FilePlusIcon />
                <span className="flex flex-col">
                  Arquivo
                  <span className="text-[11px] text-muted-foreground">PDF, documento, planilha, áudio · até 10 MB</span>
                </span>
              </DropdownMenu.Item>
            )}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <TextEditorDialog
        open={writing}
        stepText={state.miniTask.text}
        onSave={(text) => state.saveText(text)}
        onClose={() => setWriting(false)}
      />
    </>
  )
}

/** "Enviar foto": picks one or more images from the computer (the photo suggestion after a step is done). */
export function SendPhotoButton({ state }: { state: StepAttachmentsState }) {
  const inputRef = useRef<HTMLInputElement>(null)
  if (!state.photosAndFilesAvailable) return null
  return (
    <>
      <HiddenPicker inputRef={inputRef} accept={PHOTO_ACCEPT} onFiles={(files) => void state.sendPhotos(files)} />
      <Button
        variant="outline"
        size="sm"
        disabled={state.sending || state.loading}
        onClick={() => inputRef.current?.click()}
      >
        {state.sending ? <Loader2Icon className="animate-spin" /> : <ImagePlusIcon />}
        {state.sending ? 'Enviando…' : 'Enviar foto'}
      </Button>
    </>
  )
}

/** The "take out" button of an item: the second click confirms, so a slip does not delete it. */
function RemoveButton({
  confirming,
  label,
  onClick,
  onBlur,
  className,
}: {
  confirming: boolean
  label: string
  onClick: () => void
  onBlur: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      onBlur={onBlur}
      aria-label={confirming ? `Confirmar: tirar ${label}` : `Tirar ${label}`}
      title={confirming ? 'Clique de novo para tirar' : `Tirar ${label}`}
      className={
        confirming
          ? `rounded-md bg-destructive px-1.5 py-0.5 text-[11px] font-medium text-white ${className ?? ''}`
          : `grid size-6 place-content-center rounded-full bg-black/60 text-white hover:bg-black/80 [&_svg]:size-3.5 ${className ?? ''}`
      }
    >
      {confirming ? 'Tirar?' : <XIcon />}
    </button>
  )
}

/** What is attached to the step: photos, texts and files, each one with a button to take it out. */
export function StepAttachmentList({ state }: { state: StepAttachmentsState }) {
  const { photosOf, textsOf, filesOf } = useAttachments()
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  // Index of the photo open large, or null.
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const [editing, setEditing] = useState<StepText | null>(null)
  const { miniTask } = state

  const photos = photosOf(miniTask.id)
  const texts = textsOf(miniTask.id)
  const files = filesOf(miniTask.id)
  const empty = photos.length === 0 && texts.length === 0 && files.length === 0

  function handleRemove(attachmentId: string) {
    if (confirmingId !== attachmentId) {
      setConfirmingId(attachmentId)
      return
    }
    setConfirmingId(null)
    void state.remove(attachmentId)
  }
  const stopConfirming = (attachmentId: string) => () =>
    setConfirmingId((current) => (current === attachmentId ? null : current))

  return (
    <div className="flex flex-col gap-3">
      {state.loadError && <p className="text-xs text-destructive">{state.loadError}</p>}
      {empty && (
        <p className="text-sm text-muted-foreground">
          {state.photosAndFilesAvailable
            ? 'Nada anexado ainda. Use “Anexar”, no topo, para enviar uma foto, um texto ou um arquivo.'
            : 'Nada anexado ainda. Use “Anexar”, no topo, para escrever um texto.'}
        </p>
      )}

      {photos.length > 0 && (
        <ul className="grid grid-cols-3 gap-2" aria-label="Fotos do passo">
          {photos.map((photo, index) => (
            <li key={photo.id} className="relative">
              <button
                type="button"
                onClick={() => setOpenIndex(index)}
                aria-label={`Abrir a foto ${index + 1} do passo em tamanho grande`}
                className="block w-full cursor-zoom-in rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <img
                  src={photoUrl(photo.id)}
                  alt={`Foto do passo “${miniTask.text}”`}
                  loading="lazy"
                  className="aspect-square w-full rounded-md border object-cover transition-[filter] hover:brightness-90"
                />
              </button>
              <RemoveButton
                confirming={confirmingId === photo.id}
                label="esta foto"
                onClick={() => handleRemove(photo.id)}
                onBlur={stopConfirming(photo.id)}
                className="absolute top-1 right-1"
              />
            </li>
          ))}
        </ul>
      )}

      {texts.length > 0 && (
        <ul className="flex flex-col gap-2" aria-label="Textos do passo">
          {texts.map((text) => (
            <li key={text.id} className="group relative rounded-lg border bg-muted/40 py-2 pr-16 pl-3">
              <p className="line-clamp-6 text-sm whitespace-pre-wrap break-words">
                <LinkifiedText text={text.text} />
              </p>
              <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setEditing(text)}
                  aria-label="Editar este texto"
                  title="Editar este texto"
                  className="grid size-6 place-content-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground [&_svg]:size-3.5"
                >
                  <PencilIcon />
                </button>
                <RemoveButton
                  confirming={confirmingId === text.id}
                  label="este texto"
                  onClick={() => handleRemove(text.id)}
                  onBlur={stopConfirming(text.id)}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      {files.length > 0 && (
        <ul className="flex flex-col gap-1.5" aria-label="Arquivos do passo">
          {files.map((file) => (
            <li key={file.id} className="flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm">
              <FileTypeIcon name={file.name} className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium" title={file.name}>
                  {file.name}
                </span>
                <span className="block text-xs text-muted-foreground">{formatSize(file.size)}</span>
              </span>
              <a
                href={attachmentFileUrl(file.id)}
                download={file.name}
                aria-label={`Baixar “${file.name}”`}
                title="Baixar"
                className="grid size-7 place-content-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground [&_svg]:size-4"
              >
                <DownloadIcon />
              </a>
              <RemoveButton
                confirming={confirmingId === file.id}
                label="este arquivo"
                onClick={() => handleRemove(file.id)}
                onBlur={stopConfirming(file.id)}
              />
            </li>
          ))}
        </ul>
      )}

      {!empty && !miniTask.done && (
        <p className="text-xs text-muted-foreground">Entra na galeria quando o passo for feito.</p>
      )}
      {state.error && <p className="text-xs text-destructive">{state.error}</p>}
      <PhotoLightbox
        photos={photos}
        index={openIndex !== null && openIndex < photos.length ? openIndex : null}
        title={miniTask.text}
        onIndexChange={setOpenIndex}
        onClose={() => setOpenIndex(null)}
      />
      <TextEditorDialog
        open={editing !== null}
        stepText={miniTask.text}
        initialText={editing?.text}
        onSave={(text) => state.saveText(text, editing?.id)}
        onClose={() => setEditing(null)}
      />
    </div>
  )
}

const STRIP_MAX = 4

/** A small row with the first photos of a step and how many texts and files it has. Nothing when it has none. */
export function StepAttachmentStrip({ state }: { state: StepAttachmentsState }) {
  const { photosOf, textsOf, filesOf } = useAttachments()
  const photos = photosOf(state.miniTask.id)
  const texts = textsOf(state.miniTask.id).length
  const files = filesOf(state.miniTask.id).length
  if (photos.length === 0 && texts === 0 && files === 0) return null
  const extra = photos.length - STRIP_MAX
  return (
    <ul className="flex flex-wrap items-center gap-1" aria-label="Anexos do passo">
      {photos.slice(0, STRIP_MAX).map((photo) => (
        <li key={photo.id}>
          <img src={photoUrl(photo.id)} alt="" loading="lazy" className="size-8 rounded object-cover ring-1 ring-border" />
        </li>
      ))}
      {extra > 0 && <li className="text-xs text-muted-foreground">+{extra}</li>}
      {texts > 0 && (
        <li className="inline-flex items-center gap-0.5 text-xs text-muted-foreground [&_svg]:size-3.5" title="Textos">
          <StickyNoteIcon aria-hidden />
          {texts === 1 ? '1 texto' : `${texts} textos`}
        </li>
      )}
      {files > 0 && (
        <li className="inline-flex items-center gap-0.5 text-xs text-muted-foreground [&_svg]:size-3.5" title="Arquivos">
          <PaperclipIcon aria-hidden />
          {files === 1 ? '1 arquivo' : `${files} arquivos`}
        </li>
      )}
    </ul>
  )
}
