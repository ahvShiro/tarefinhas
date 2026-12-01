import { useMemo, useState } from 'react'
import { ChevronLeftIcon, ChevronRightIcon, DownloadIcon, StickyNoteIcon } from 'lucide-react'
import { FileTypeIcon } from '@/components/attachmentIcons'
import { PhotoLightbox } from '@/components/PhotoLightbox'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useProgressTheme } from '@/controllers/progressThemeStore'
import { useAttachments } from '@/controllers/useAttachments'
import { doneTime } from '@/models/completed'
import type { MainTask } from '@/models/mainTask'
import type { MiniTask } from '@/models/miniTask'
import { dayKeyOf, type CycleWeek } from '@/models/progressCycle'
import { attachmentFileUrl, photoUrl } from '@/models/repositories/attachmentStore'
import { entryDayKey, formatSize, galleryEntries, type GalleryEntry, type TaskPhoto } from '@/models/stepAttachment'

interface WeekPanelProps {
  weeks: CycleWeek[]
  /** The steps the weeks came from (the person's, or the example): their records are looked up with them. */
  miniTasks: MiniTask[]
  getMainTask: (id: string) => MainTask | undefined
  /** Index of the open week; null closes the panel. */
  index: number | null
  onIndexChange: (index: number) => void
  onClose: () => void
}

const WEEKDAYS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']

/**
 * One week of "Progresso", in a panel at the right (from the bottom on a phone): the numbers of the week, the
 * photos, texts and files of the steps done in it, and the steps by task. ‹ › go to the other weeks of the month.
 */
export function WeekPanel({ weeks, miniTasks, getMainTask, index, onIndexChange, onClose }: WeekPanelProps) {
  const week = index === null ? null : weeks[index]
  return (
    <Dialog open={week !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="top-auto right-0 bottom-0 left-0 max-h-[85dvh] w-full max-w-none translate-x-0 translate-y-0 content-start overflow-y-auto rounded-none rounded-t-2xl sm:top-0 sm:left-auto sm:h-dvh sm:max-h-none sm:w-[26rem] sm:max-w-[90vw] sm:rounded-none data-open:slide-in-from-bottom data-open:zoom-in-100 data-closed:slide-out-to-bottom data-closed:zoom-out-100 sm:data-open:slide-in-from-right sm:data-closed:slide-out-to-right"
        onKeyDown={(event) => {
          if (index === null || event.target instanceof HTMLInputElement) return
          if (event.key === 'ArrowLeft' && index > 0) onIndexChange(index - 1)
          if (event.key === 'ArrowRight' && index < weeks.length - 1) onIndexChange(index + 1)
        }}
      >
        {week && index !== null && (
          <WeekBody
            week={week}
            miniTasks={miniTasks}
            getMainTask={getMainTask}
            hasPrevious={index > 0}
            hasNext={index < weeks.length - 1}
            onMove={(delta) => onIndexChange(index + delta)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function WeekBody({
  week,
  miniTasks,
  getMainTask,
  hasPrevious,
  hasNext,
  onMove,
}: {
  week: CycleWeek
  miniTasks: MiniTask[]
  getMainTask: (id: string) => MainTask | undefined
  hasPrevious: boolean
  hasNext: boolean
  onMove: (delta: number) => void
}) {
  const { attachments, available } = useAttachments()
  const [photoIndex, setPhotoIndex] = useState<number | null>(null)
  const theme = useProgressTheme()

  const records = useMemo(() => {
    const days = new Set(week.days.map((day) => day.key))
    return galleryEntries(attachments, miniTasks, getMainTask)
      .filter((entry) => days.has(entryDayKey(entry)))
      .reverse()
  }, [attachments, miniTasks, getMainTask, week])
  const photos = records.filter((entry): entry is GalleryEntry & { attachment: TaskPhoto } => entry.attachment.kind === 'photo')
  const others = records.filter((entry) => entry.attachment.kind !== 'photo')

  const onTime = week.onTime.total === 0 ? '—' : `${Math.round((week.onTime.done / week.onTime.total) * 100)}%`
  const most = Math.max(1, ...week.days.map((day) => day.done))

  return (
    <>
      <DialogHeader className="pr-8">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" disabled={!hasPrevious} onClick={() => onMove(-1)} aria-label="Semana anterior">
            <ChevronLeftIcon />
          </Button>
          <DialogTitle className="font-display text-xl">{week.label}</DialogTitle>
          <Button variant="ghost" size="icon-sm" disabled={!hasNext} onClick={() => onMove(1)} aria-label="Próxima semana">
            <ChevronRightIcon />
          </Button>
        </div>
        <DialogDescription>
          {week.current ? 'Esta semana, ainda em andamento.' : week.future ? 'Esta semana ainda não chegou.' : 'Semana fechada.'}
        </DialogDescription>
      </DialogHeader>

      <dl className="grid grid-cols-3 gap-2">
        <Stat label="Passos" value={String(week.steps.length)} />
        <Stat label="No prazo" value={onTime} />
        <Stat label="Dias ativos" value={`${week.activeDays}/7`} />
      </dl>

      {/* The days of the week, as small bars: how the steps spread. */}
      <div className="flex items-end gap-1.5" aria-label="Passos por dia">
        {week.days.map((day, position) => (
          <div key={day.key} className="flex flex-1 flex-col items-center gap-1" title={`${day.done} ${day.done === 1 ? 'passo' : 'passos'}`}>
            <span className="text-[10px] text-muted-foreground tabular-nums">{day.done > 0 ? day.done : ''}</span>
            <span
              className="w-full rounded-sm bg-foreground/15"
              style={{
                height: 4 + (day.done / most) * 36,
                opacity: day.future ? 0.4 : 1,
                backgroundColor: day.done > 0 ? theme.days.color : undefined,
              }}
            />
            <span className={day.today ? 'text-[11px] font-semibold' : 'text-[11px] text-muted-foreground'}>{WEEKDAYS[position]}</span>
          </div>
        ))}
      </div>

      {available && records.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Registros da semana</h3>
          {photos.length > 0 && (
            <div className="grid grid-cols-3 gap-1.5">
              {photos.map((entry, position) => (
                <button
                  key={entry.attachment.id}
                  type="button"
                  onClick={() => setPhotoIndex(position)}
                  className="aspect-square overflow-hidden rounded-md ring-1 ring-foreground/10"
                  title={entry.miniTask.text}
                >
                  <img src={photoUrl(entry.attachment.id)} alt={entry.miniTask.text} className="size-full object-cover" loading="lazy" />
                </button>
              ))}
            </div>
          )}
          {others.map((entry) => (
            <div key={entry.attachment.id} className="flex items-start gap-2 rounded-md border p-2">
              <span className="mt-0.5 shrink-0 [&_svg]:size-4" style={{ color: entry.mainTask.color }}>
                {entry.attachment.kind === 'file' ? <FileTypeIcon name={entry.attachment.name} /> : <StickyNoteIcon />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs text-muted-foreground">{entry.miniTask.text}</p>
                {entry.attachment.kind === 'text' ? (
                  <p className="line-clamp-3 text-sm whitespace-pre-line">{entry.attachment.text}</p>
                ) : entry.attachment.kind === 'file' ? (
                  <p className="truncate text-sm">
                    {entry.attachment.name} <span className="text-xs text-muted-foreground">· {formatSize(entry.attachment.size)}</span>
                  </p>
                ) : null}
              </div>
              {entry.attachment.kind === 'file' && (
                <a href={attachmentFileUrl(entry.attachment.id)} download className="shrink-0 text-muted-foreground hover:text-foreground [&_svg]:size-4" aria-label="Baixar arquivo">
                  <DownloadIcon />
                </a>
              )}
            </div>
          ))}
          <PhotoLightbox
            photos={photos.map((entry) => entry.attachment)}
            index={photoIndex}
            title={photoIndex === null ? '' : (photos[photoIndex]?.miniTask.text ?? '')}
            onIndexChange={setPhotoIndex}
            onClose={() => setPhotoIndex(null)}
          />
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-medium">Passos feitos</h3>
        {week.tasks.length === 0 && <p className="text-sm text-muted-foreground">Nenhum passo feito nesta semana.</p>}
        {week.tasks.map((share) => (
          <div key={share.mainTask.id} className="flex flex-col gap-1">
            <p className="flex items-center gap-2 text-sm font-medium">
              <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: share.mainTask.color }} />
              <span className="min-w-0 truncate">{share.mainTask.name}</span>
              <span className="ml-auto text-xs font-normal text-muted-foreground tabular-nums">{share.count}</span>
            </p>
            <ul className="flex flex-col gap-0.5 pl-4.5">
              {week.steps
                .filter((step) => step.mainTaskId === share.mainTask.id)
                .map((step) => (
                  <li key={step.id} className="flex gap-2 text-sm">
                    <span className="min-w-0 flex-1">{step.text}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{dayName(doneTime(step), week)}</span>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </section>
    </>
  )
}

function dayName(iso: string, week: CycleWeek): string {
  const key = dayKeyOf(new Date(iso))
  const position = week.days.findIndex((day) => day.key === key)
  return position >= 0 ? WEEKDAYS[position] : ''
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border px-2.5 py-2">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="font-heading text-xl font-semibold tabular-nums">{value}</dd>
    </div>
  )
}
