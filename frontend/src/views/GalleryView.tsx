import { useMemo, useState } from 'react'
import { CheckIcon, DownloadIcon, Loader2Icon, Trash2Icon, XIcon } from 'lucide-react'
import { Link } from 'react-router'
import { AppBottomNav } from '@/components/AppBottomNav'
import { AppBrand } from '@/components/AppBrand'
import { FileTypeIcon } from '@/components/attachmentIcons'
import { DeleteAttachmentsDialog, StepsWithoutRecordsDialog } from '@/components/GalleryDialogs'
import { GalleryToolbar } from '@/components/GalleryToolbar'
import { GalleryViewer } from '@/components/GalleryViewer'
import { COLUMN_OFFSETS, shapeOfAttachment, toColumns, useColumnCount } from '@/components/galleryLayout'
import { ProfileButton } from '@/components/ProfileButton'
import { Button, buttonVariants } from '@/components/ui/button'
import { useAttachments } from '@/controllers/useAttachments'
import { useTasks } from '@/controllers/useTasks'
import { useToast } from '@/controllers/useToast'
import { cn } from '@/lib/utils'
import { photoUrl } from '@/models/repositories/attachmentStore'
import {
  EMPTY_FILTERS,
  FAMILY_LABELS,
  carouselOf,
  countLabel,
  downloadNameOf,
  fileFamilyOf,
  filterGallery,
  formatDay,
  formatSize,
  galleryEntries,
  sortGallery,
  stepsWithoutRecords,
  zipNameOf,
  type GalleryEntry,
  type GalleryFilters,
  type GallerySort,
} from '@/models/stepAttachment'
import { PROGRESS_LINK, ROUTES } from './routes'

/**
 * The gallery: the photos, texts and files of every step that is done, loose like Pinterest. Search, filter by
 * date and kind, change the order, select many to download (.zip) or delete, and see which done steps still have
 * nothing attached. A click opens the item with its task and a carousel of the items of the same MainTask.
 */
export function GalleryView() {
  const { loading: tasksLoading, loadFailed, miniTasks, getMainTask } = useTasks()
  const {
    available,
    loading: attachmentsLoading,
    loadError,
    attachments,
    deleteAttachments,
    downloadAttachments,
  } = useAttachments()
  const [openId, setOpenId] = useState<string | null>(null)
  const [filters, setFilters] = useState<GalleryFilters>(EMPTY_FILTERS)
  const [sort, setSort] = useState<GallerySort>('newest')
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [missingOpen, setMissingOpen] = useState(false)
  // Items waiting for the delete confirmation.
  const [toDelete, setToDelete] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const columnCount = useColumnCount()
  const { toast } = useToast()

  const entries = useMemo(
    () => galleryEntries(attachments, miniTasks, getMainTask),
    [attachments, miniTasks, getMainTask],
  )
  const shown = useMemo(() => sortGallery(filterGallery(entries, filters), sort), [entries, filters, sort])
  const columns = useMemo(
    () => toColumns(shown, columnCount, (entry) => shapeOfAttachment(entry.attachment)),
    [shown, columnCount],
  )
  const missing = useMemo(
    () => stepsWithoutRecords(miniTasks, attachments, getMainTask),
    [miniTasks, attachments, getMainTask],
  )

  const open = entries.find((entry) => entry.attachment.id === openId)
  const carousel = open ? carouselOf(entries, open.mainTask.id) : []
  // Only the selected items that are still shown count (a filter can hide some).
  const selectedShown = shown.filter((entry) => selected.has(entry.attachment.id))

  function toggleSelecting() {
    setSelecting((current) => !current)
    setSelected(new Set())
    setActionError(null)
  }

  function toggleSelected(id: string) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function download(items: GalleryEntry[], what: string) {
    if (items.length === 0) return
    setBusy(true)
    setActionError(null)
    const result = await downloadAttachments(
      items.map((entry) => ({
        attachment: entry.attachment,
        fileName: downloadNameOf(entry),
        date: new Date(entry.miniTask.doneAt ?? entry.attachment.createdAt),
      })),
      zipNameOf(what),
    )
    setBusy(false)
    if (!result.ok) setActionError(result.message)
    else toast(`Download de ${countLabel(items.length)} (.zip) começou.`)
  }

  async function confirmDelete() {
    const ids = toDelete
    // The open item is going away: show the next one of its carousel, or close.
    if (open && ids.includes(open.attachment.id)) {
      const rest = carousel.filter((entry) => !ids.includes(entry.attachment.id))
      setOpenId(rest[0]?.attachment.id ?? null)
    }
    setBusy(true)
    setActionError(null)
    const result = await deleteAttachments(ids)
    setBusy(false)
    setSelected((current) => new Set([...current].filter((id) => !ids.includes(id))))
    if (!result.ok) setActionError(result.message)
    else toast(ids.length === 1 ? 'Registro apagado.' : `${ids.length} registros apagados.`)
  }

  const ready = available && !tasksLoading && !attachmentsLoading && !loadFailed && !loadError

  return (
    <div className="flex min-h-dvh flex-col gap-4 p-3 pb-40 md:pb-24">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <AppBrand />
          <h1 className="font-heading text-lg font-semibold">Galeria</h1>
          {entries.length > 0 && <span className="text-sm text-muted-foreground">{countLabel(entries.length)}</span>}
        </div>
        <div className="flex items-center gap-2">
          {/* On phones the bottom menu has these. */}
          <div className="hidden items-center gap-2 md:flex">
            <Link to={ROUTES.tasks} className={buttonVariants({ variant: 'outline' })}>
              Visão geral
            </Link>
            <Link to={ROUTES.pick} className={buttonVariants({ variant: 'outline' })}>
              Escolher tarefas do dia
            </Link>
            <Link to={PROGRESS_LINK} className={buttonVariants({ variant: 'outline' })}>
              Progresso
            </Link>
          </div>
          <div className="hidden md:block">
            <ProfileButton />
          </div>
        </div>
      </header>

      {!available ? (
        <p className="text-sm text-muted-foreground">A galeria só funciona no servidor local por enquanto.</p>
      ) : tasksLoading || attachmentsLoading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : loadFailed || loadError ? (
        <p className="text-sm text-muted-foreground">
          {loadError ?? 'Não foi possível carregar as tarefas.'} Recarregue a página para tentar de novo.
        </p>
      ) : (
        <GalleryToolbar
          filters={filters}
          onFiltersChange={setFilters}
          sort={sort}
          onSortChange={setSort}
          shown={shown.length}
          total={entries.length}
          missingCount={missing.length}
          onOpenMissing={() => setMissingOpen(true)}
          selecting={selecting}
          onToggleSelecting={toggleSelecting}
        />
      )}

      {actionError && <p className="text-sm text-destructive">{actionError}</p>}

      {ready &&
        (entries.length === 0 ? (
          <div className="grid flex-1 place-content-center gap-1 text-center">
            <p className="font-medium">Nada na galeria ainda.</p>
            <p className="text-sm text-muted-foreground">
              Abra um passo, anexe uma foto, um texto ou um arquivo de como você fez e marque o passo como feito.
            </p>
          </div>
        ) : shown.length === 0 ? (
          <div className="grid flex-1 place-content-center gap-2 text-center">
            <p className="font-medium">Nenhum registro com esses filtros.</p>
            <Button variant="outline" className="justify-self-center" onClick={() => setFilters(EMPTY_FILTERS)}>
              Limpar filtros
            </Button>
          </div>
        ) : (
          <div className="flex items-start gap-4 sm:gap-5" role="list">
            {columns.map((column, index) => (
              <ul
                key={index}
                role="presentation"
                className="flex min-w-0 flex-1 flex-col gap-4 sm:gap-6"
                style={{ paddingTop: COLUMN_OFFSETS[index % COLUMN_OFFSETS.length] }}
              >
                {column.map((entry) => (
                  <li key={entry.attachment.id} role="listitem">
                    <GalleryCard
                      entry={entry}
                      selecting={selecting}
                      selected={selected.has(entry.attachment.id)}
                      onOpen={() =>
                        selecting ? toggleSelected(entry.attachment.id) : setOpenId(entry.attachment.id)
                      }
                    />
                  </li>
                ))}
              </ul>
            ))}
          </div>
        ))}

      {selecting && ready && (
        <div className="fixed inset-x-3 bottom-20 z-40 mx-auto md:bottom-3 flex max-w-2xl flex-wrap items-center gap-2 rounded-2xl border bg-popover p-2 pl-4 shadow-lg">
          <span className="text-sm font-medium">
            {selectedShown.length === 0
              ? 'Toque nos registros para selecionar'
              : selectedShown.length === 1
                ? '1 selecionado'
                : `${selectedShown.length} selecionados`}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              setSelected(
                selectedShown.length === shown.length
                  ? new Set()
                  : new Set(shown.map((entry) => entry.attachment.id)),
              )
            }
          >
            {selectedShown.length === shown.length ? 'Desmarcar todos' : 'Selecionar todos'}
          </Button>
          <div className="ml-auto flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={busy || selectedShown.length === 0}
              onClick={() => void download(selectedShown, 'selecionados')}
            >
              {busy ? <Loader2Icon className="animate-spin" /> : <DownloadIcon />}
              Baixar (.zip)
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={busy || selectedShown.length === 0}
              onClick={() => setToDelete(selectedShown.map((entry) => entry.attachment.id))}
            >
              <Trash2Icon />
              Apagar
            </Button>
            <Button variant="ghost" size="icon-sm" onClick={toggleSelecting} aria-label="Sair da seleção" title="Sair da seleção">
              <XIcon />
            </Button>
          </div>
        </div>
      )}

      <GalleryViewer
        entry={open}
        carousel={carousel}
        steps={
          !open
            ? []
            : open.archived
              ? // The task was deleted: its steps are the ones whose attachments stayed.
                [...new Map(carousel.map((entry) => [entry.miniTask.id, entry.miniTask])).values()]
              : miniTasks.filter((miniTask) => miniTask.mainTaskId === open.mainTask.id)
        }
        busy={busy}
        onSelect={setOpenId}
        onDownloadTask={() => open && void download(carousel, open.mainTask.name)}
        onDelete={(id) => setToDelete([id])}
        onClose={() => setOpenId(null)}
      />
      <AppBottomNav />
      <StepsWithoutRecordsDialog open={missingOpen} steps={missing} onClose={() => setMissingOpen(false)} />
      <DeleteAttachmentsDialog
        count={toDelete.length}
        onConfirm={() => void confirmDelete()}
        onClose={() => setToDelete([])}
      />
    </div>
  )
}

function GalleryCard({
  entry,
  selecting,
  selected,
  onOpen,
}: {
  entry: GalleryEntry
  selecting: boolean
  selected: boolean
  onOpen: () => void
}) {
  const { attachment, miniTask, mainTask } = entry
  const day = formatDay(miniTask.doneAt ?? attachment.createdAt)
  const what = attachment.kind === 'photo' ? 'foto' : attachment.kind === 'text' ? 'texto' : 'arquivo'
  const isPhoto = attachment.kind === 'photo'

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={
        selecting
          ? `${what} de ${miniTask.text}, feito em ${day}. ${selected ? 'Desmarcar' : 'Selecionar'}`
          : `${what} de ${miniTask.text}, feito em ${day}. Abrir`
      }
      aria-pressed={selecting ? selected : undefined}
      className={cn(
        'group relative flex w-full flex-col overflow-hidden rounded-3xl bg-muted text-left shadow-sm outline-none transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none motion-reduce:hover:translate-y-0',
        selected && 'ring-4 ring-primary',
      )}
      style={{
        aspectRatio: shapeOfAttachment(attachment),
        ...(isPhoto ? {} : { backgroundColor: `color-mix(in srgb, ${mainTask.color} 16%, var(--card))` }),
      }}
    >
      {attachment.kind === 'photo' ? (
        <>
          <img
            src={photoUrl(attachment.id)}
            alt=""
            loading="lazy"
            className={cn(
              'absolute inset-0 size-full object-cover transition-[filter,scale] duration-200 group-hover:brightness-90',
              selected && 'scale-95 rounded-2xl',
            )}
          />
          <div className="absolute inset-x-0 top-0 flex flex-col gap-0.5 bg-linear-to-b from-black/70 via-black/35 to-transparent px-3 pt-2.5 pb-8 text-white">
            <span className={cn('line-clamp-2 text-sm font-semibold [text-shadow:0_1px_2px_rgb(0_0_0/0.5)]', selecting && 'pr-7')}>
              {miniTask.text}
            </span>
            <span className="flex items-center gap-1.5 text-xs text-white/85">
              <span className="size-2 shrink-0 rounded-full ring-1 ring-white/70" style={{ backgroundColor: mainTask.color }} />
              {day}
            </span>
          </div>
        </>
      ) : (
        <>
          <div className={cn('flex flex-col gap-0.5 px-3.5 pt-3', selecting && 'pr-10')}>
            <span className="line-clamp-2 text-sm font-semibold">{miniTask.text}</span>
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: mainTask.color }} />
              {day}
            </span>
          </div>
          {attachment.kind === 'text' ? (
            // The text fades at the bottom when it does not fit.
            <p className="min-h-0 flex-1 overflow-hidden px-3.5 pt-2 pb-3 text-sm leading-relaxed whitespace-pre-wrap break-words [mask-image:linear-gradient(to_bottom,black_70%,transparent)]">
              {attachment.text}
            </p>
          ) : (
            <div className="flex min-h-0 flex-1 items-center gap-3 px-3.5 pb-3">
              <span
                className="grid size-12 shrink-0 place-content-center rounded-2xl text-white [&_svg]:size-6"
                style={{ backgroundColor: mainTask.color }}
              >
                <FileTypeIcon name={attachment.name} aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="line-clamp-2 text-sm font-medium break-words">{attachment.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {FAMILY_LABELS[fileFamilyOf(attachment.name)]} · {formatSize(attachment.size)}
                </span>
              </span>
            </div>
          )}
        </>
      )}
      {selecting && (
        <span
          aria-hidden
          className={cn(
            'absolute top-2.5 right-2.5 grid size-6 place-content-center rounded-full border-2 border-white shadow [&_svg]:size-4',
            selected ? 'bg-primary text-primary-foreground' : 'bg-black/30',
          )}
        >
          {selected && <CheckIcon />}
        </span>
      )}
    </button>
  )
}
