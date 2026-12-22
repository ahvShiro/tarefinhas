import { useEffect, useState, type KeyboardEvent } from 'react'
import {
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleIcon,
  DownloadIcon,
  FolderDownIcon,
  Loader2Icon,
  PencilIcon,
  Trash2Icon,
} from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useAttachments } from '@/controllers/useAttachments'
import { useToast } from '@/controllers/useToast'
import { downloadBlob, textFile } from '@/lib/download'
import { cn } from '@/lib/utils'
import type { MiniTask } from '@/models/miniTask'
import { attachmentFileUrl, fetchAttachmentBlob, photoUrl } from '@/models/repositories/attachmentStore'
import {
  FAMILY_LABELS,
  KIND_LABELS,
  countLabel,
  downloadNameOf,
  fileFamilyOf,
  formatDay,
  formatSize,
  isPlainTextFile,
  type GalleryEntry,
  type StepFile,
} from '@/models/stepAttachment'
import { AttachmentIcon, FileTypeIcon } from './attachmentIcons'
import { LinkifiedText } from './LinkifiedText'
import { TextEditorDialog } from './TextEditorDialog'

interface GalleryViewerProps {
  /** The item open now. Undefined closes the viewer. */
  entry?: GalleryEntry
  /** The gallery items of the same MainTask, in step order. The open item is one of them. */
  carousel: GalleryEntry[]
  /** All the steps of the MainTask, done or not. */
  steps: MiniTask[]
  /** True while a download or delete is running. */
  busy: boolean
  onSelect: (attachmentId: string) => void
  /** Downloads every item of the carousel (the same MainTask) in one .zip. */
  onDownloadTask: () => void
  /** Asks to delete this item (the screen confirms first). */
  onDelete: (attachmentId: string) => void
  onClose: () => void
}

/**
 * One item of the gallery, large (a photo, a text, or a file with its preview): download it, see its step and
 * MainTask, and go through the items of the other steps of the same MainTask (buttons, thumbnails or arrow keys).
 */
export function GalleryViewer({
  entry,
  carousel,
  steps,
  busy,
  onSelect,
  onDownloadTask,
  onDelete,
  onClose,
}: GalleryViewerProps) {
  const { editText } = useAttachments()
  const { toast } = useToast()
  const [editing, setEditing] = useState(false)
  const index = entry ? carousel.findIndex((item) => item.attachment.id === entry.attachment.id) : -1
  const previous = index > 0 ? carousel[index - 1] : undefined
  const next = index >= 0 && index < carousel.length - 1 ? carousel[index + 1] : undefined

  function handleKeyDown(event: KeyboardEvent) {
    // Arrows move the cursor inside a field or the audio player.
    if (event.target instanceof HTMLElement && event.target.closest('textarea, input, audio')) return
    if (event.key === 'ArrowLeft' && previous) {
      event.preventDefault()
      onSelect(previous.attachment.id)
    }
    if (event.key === 'ArrowRight' && next) {
      event.preventDefault()
      onSelect(next.attachment.id)
    }
  }

  const orderedSteps = [...steps].sort((a, b) => a.position - b.position)
  const stepNumber = entry ? orderedSteps.findIndex((step) => step.id === entry.miniTask.id) + 1 : 0
  const attachment = entry?.attachment
  const kindLabel = attachment ? KIND_LABELS[attachment.kind].one : ''

  return (
    <Dialog open={entry !== undefined} onOpenChange={(open) => !open && onClose()}>
      {entry && attachment && (
        <DialogContent
          onKeyDown={handleKeyDown}
          className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-5xl md:grid-cols-[minmax(0,1fr)_20rem] md:grid-rows-[auto_minmax(0,1fr)] md:overflow-hidden"
        >
          {/* Which task this item is about, first and large, in the color of the task. */}
          <header
            className="flex flex-col gap-1 border-l-[6px] px-4 py-3 pr-12 md:col-span-2 md:px-5"
            style={{
              borderLeftColor: entry.mainTask.color,
              backgroundColor: `color-mix(in srgb, ${entry.mainTask.color} 22%, var(--popover))`,
            }}
          >
            <p className="text-[11px] font-semibold tracking-wider text-foreground/60 uppercase">Tarefa</p>
            <DialogTitle className="font-heading text-xl leading-tight font-semibold md:text-2xl">
              {entry.mainTask.name}
            </DialogTitle>
            <p className="text-sm">
              <span className="font-semibold">
                Passo {stepNumber} de {orderedSteps.length}:
              </span>{' '}
              {entry.miniTask.text}
              <span className="text-foreground/60">
                {' '}
                · feito em {formatDay(entry.miniTask.doneAt ?? attachment.createdAt)}
              </span>
            </p>
          </header>

          <div className="flex min-w-0 flex-col gap-3 bg-muted/60 p-3 md:overflow-y-auto md:p-4">
            {/* A text or a file fills the width: the arrows get their own space at the sides. */}
            <div
              className={cn(
                'relative grid min-h-64 place-items-center',
                attachment.kind !== 'photo' && carousel.length > 1 && 'px-12',
              )}
            >
              {attachment.kind === 'photo' ? (
                <img
                  key={attachment.id}
                  src={photoUrl(attachment.id)}
                  alt={`Foto do passo “${entry.miniTask.text}”`}
                  className="max-h-[55dvh] w-auto max-w-full rounded-lg object-contain md:max-h-[62dvh]"
                />
              ) : attachment.kind === 'text' ? (
                <div
                  className="max-h-[55dvh] w-full max-w-2xl overflow-y-auto rounded-2xl px-6 pt-12 pb-6 text-base leading-relaxed whitespace-pre-wrap break-words shadow-sm md:max-h-[62dvh]"
                  style={{ backgroundColor: `color-mix(in srgb, ${entry.mainTask.color} 14%, var(--card))` }}
                >
                  <LinkifiedText text={attachment.text} />
                </div>
              ) : (
                <FilePreview key={attachment.id} file={attachment} color={entry.mainTask.color} />
              )}
              <span
                className="absolute top-2 left-2 max-w-[70%] truncate rounded-full px-2.5 py-1 text-xs font-semibold text-white shadow-sm"
                style={{ backgroundColor: `color-mix(in srgb, ${entry.mainTask.color} 75%, black)` }}
              >
                {entry.mainTask.name} · Passo {stepNumber}
              </span>
              {previous && (
                <CarouselButton side="left" label="Anterior" onClick={() => onSelect(previous.attachment.id)} />
              )}
              {next && <CarouselButton side="right" label="Próximo" onClick={() => onSelect(next.attachment.id)} />}
            </div>
            {carousel.length > 1 && (
              <div className="flex flex-col gap-1.5">
                <p className="text-center text-xs text-muted-foreground">
                  {index + 1} de {countLabel(carousel.length)} de “{entry.mainTask.name}”
                </p>
                <ul className="flex gap-2 overflow-x-auto pb-1">
                  {carousel.map((item) => {
                    const current = item.attachment.id === attachment.id
                    return (
                      <li key={item.attachment.id} className="shrink-0">
                        <button
                          type="button"
                          onClick={() => onSelect(item.attachment.id)}
                          aria-label={`${KIND_LABELS[item.attachment.kind].one} do passo “${item.miniTask.text}”`}
                          aria-current={current ? 'true' : undefined}
                          className={cn(
                            'block size-16 overflow-hidden rounded-md ring-offset-2 ring-offset-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                            current ? 'ring-2 ring-foreground' : 'opacity-70 hover:opacity-100',
                          )}
                        >
                          {item.attachment.kind === 'photo' ? (
                            <img src={photoUrl(item.attachment.id)} alt="" className="size-full object-cover" />
                          ) : (
                            <span
                              className="grid size-full place-content-center text-foreground/70 [&_svg]:size-6"
                              style={{ backgroundColor: `color-mix(in srgb, ${item.mainTask.color} 22%, var(--card))` }}
                            >
                              <AttachmentIcon attachment={item.attachment} aria-hidden />
                            </span>
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </div>

          <aside className="flex min-w-0 flex-col gap-4 p-4 md:overflow-y-auto">
            {entry.archived && (
              <p className="rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                Este passo foi excluído. O registro ficou porque ele estava concluído.
              </p>
            )}

            {entry.mainTask.description ? (
              <div className="flex flex-col gap-1">
                <p className="text-xs font-medium text-muted-foreground">Sobre a tarefa</p>
                <DialogDescription className="whitespace-pre-wrap text-foreground">
                  {entry.mainTask.description}
                </DialogDescription>
              </div>
            ) : (
              <DialogDescription className="sr-only">Registro do passo e passos da tarefa</DialogDescription>
            )}

            <p className="text-xs text-muted-foreground">
              {kindLabel[0].toUpperCase() + kindLabel.slice(1)} enviad{attachment.kind === 'photo' ? 'a' : 'o'} em{' '}
              {formatDay(attachment.createdAt)}
              {attachment.kind === 'text' && attachment.updatedAt && ` · alterado em ${formatDay(attachment.updatedAt)}`}
            </p>

            <div className="flex flex-wrap gap-2">
              {attachment.kind === 'text' ? (
                <>
                  <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                    <PencilIcon />
                    Editar texto
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => downloadBlob(textFile(attachment.text), downloadNameOf(entry))}
                  >
                    <DownloadIcon />
                    Baixar (.txt)
                  </Button>
                </>
              ) : (
                <a
                  href={attachmentFileUrl(attachment.id)}
                  download={downloadNameOf(entry)}
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  <DownloadIcon />
                  Baixar {kindLabel}
                </a>
              )}
              {carousel.length > 1 && (
                <Button variant="outline" size="sm" disabled={busy} onClick={onDownloadTask}>
                  {busy ? <Loader2Icon className="animate-spin" /> : <FolderDownIcon />}
                  Baixar os {carousel.length} da tarefa (.zip)
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => onDelete(attachment.id)}
                className="text-destructive hover:text-destructive"
              >
                <Trash2Icon />
                Apagar {kindLabel}
              </Button>
            </div>

            <div className="flex flex-col gap-1.5">
              <p className="text-xs font-medium text-muted-foreground">Passos da tarefa</p>
              <ul className="flex flex-col gap-1">
                {orderedSteps.map((step) => (
                  <li
                    key={step.id}
                    aria-current={step.id === entry.miniTask.id ? 'step' : undefined}
                    className={cn(
                      'flex items-start gap-2 rounded-md px-2 py-1.5 text-sm [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0',
                      step.id === entry.miniTask.id && 'bg-muted font-medium',
                    )}
                  >
                    {step.done ? (
                      <CheckCircle2Icon style={{ color: entry.mainTask.color }} aria-label="Feito" />
                    ) : (
                      <CircleIcon className="text-muted-foreground" aria-label="Não feito" />
                    )}
                    <span className={cn(step.done && step.id !== entry.miniTask.id && 'text-muted-foreground')}>
                      {step.text}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
          <TextEditorDialog
            open={editing && attachment.kind === 'text'}
            stepText={entry.miniTask.text}
            initialText={attachment.kind === 'text' ? attachment.text : ''}
            onSave={async (text) => {
              const result = await editText(attachment.id, text)
              if (result.ok) toast('Texto alterado.')
              return result
            }}
            onClose={() => setEditing(false)}
          />
        </DialogContent>
      )}
    </Dialog>
  )
}

const TEXT_PREVIEW_LIMIT = 20_000

/**
 * A file, large: a PDF opens in the browser's own viewer, an audio plays, a text file shows its text. Other files
 * (documents, sheets, slides) show their icon and need to be downloaded.
 */
function FilePreview({ file, color }: { file: StepFile; color: string }) {
  const family = fileFamilyOf(file.name)
  const plainText = isPlainTextFile(file.name)
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [text, setText] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (family !== 'pdf' && !plainText) return
    let cancelled = false
    let url: string | null = null
    fetchAttachmentBlob(file.id)
      .then(async (blob) => {
        if (cancelled) return
        if (family === 'pdf') {
          // The server sends files as downloads; a local copy of the bytes opens in the viewer instead.
          url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }))
          setPdfUrl(url)
        } else {
          const content = await blob.text()
          if (!cancelled) setText(content.slice(0, TEXT_PREVIEW_LIMIT))
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [file.id, family, plainText])

  const header = (
    <div className="flex items-center gap-3">
      <span className="grid size-12 shrink-0 place-content-center rounded-2xl text-white [&_svg]:size-6" style={{ backgroundColor: color }}>
        <FileTypeIcon name={file.name} aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block font-medium break-words">{file.name}</span>
        <span className="block text-xs text-muted-foreground">
          {FAMILY_LABELS[family]} · {formatSize(file.size)}
        </span>
      </span>
    </div>
  )

  return (
    <div className="flex w-full max-w-3xl flex-col gap-3 rounded-2xl bg-card p-4 pt-12 shadow-sm">
      {header}
      {family === 'audio' ? (
        <audio controls preload="metadata" src={attachmentFileUrl(file.id)} className="w-full">
          Seu navegador não toca este áudio. Baixe o arquivo para ouvir.
        </audio>
      ) : family === 'pdf' ? (
        pdfUrl ? (
          <iframe title={`PDF: ${file.name}`} src={pdfUrl} className="h-[50dvh] w-full rounded-lg border md:h-[55dvh]" />
        ) : (
          <p className="text-sm text-muted-foreground">{failed ? 'Não foi possível abrir o PDF.' : 'Abrindo o PDF…'}</p>
        )
      ) : plainText ? (
        text !== null ? (
          <pre className="max-h-[45dvh] overflow-auto rounded-lg bg-muted/60 p-3 font-mono text-xs whitespace-pre-wrap break-words">
            {text}
            {file.size > TEXT_PREVIEW_LIMIT && '\n…'}
          </pre>
        ) : (
          <p className="text-sm text-muted-foreground">{failed ? 'Não foi possível abrir o arquivo.' : 'Abrindo…'}</p>
        )
      ) : (
        <p className="text-sm text-muted-foreground">Baixe o arquivo para abrir no programa do computador.</p>
      )}
    </div>
  )
}

function CarouselButton({ side, label, onClick }: { side: 'left' | 'right'; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        'absolute top-1/2 grid size-10 -translate-y-1/2 place-content-center rounded-full bg-background/90 text-foreground shadow-md outline-none hover:bg-background focus-visible:ring-3 focus-visible:ring-ring/50 [&_svg]:size-5',
        side === 'left' ? 'left-2' : 'right-2',
      )}
    >
      {side === 'left' ? <ChevronLeftIcon /> : <ChevronRightIcon />}
    </button>
  )
}
