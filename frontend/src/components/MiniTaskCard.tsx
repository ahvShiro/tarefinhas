import type { MouseEvent, PointerEvent, ReactNode } from 'react'
import { AlarmClockIcon, ImageIcon } from 'lucide-react'
import { useBalloonTheme } from '@/controllers/balloonThemeStore'
import { cn } from '@/lib/utils'
import { Checkbox } from '@/components/ui/checkbox'
import type { DeadlineHint } from '@/models/focus'
import { hasExactMinutes, type MiniTask } from '@/models/miniTask'
import { GlassBubble } from './glass/GlassBubble'

interface MiniTaskCardProps {
  miniTask: MiniTask
  color: string
  onToggleDone?: () => void
  compact?: boolean
  className?: string
  /** Close or past deadline of the MainTask. Shown only while the step is not done. */
  deadline?: DeadlineHint | null
  /** How many photos prove the step. Shown when more than 0. */
  photoCount?: number
  /** Plays the motion a drop left for this step (pour into "Em foco", land in the bank). */
  motionKey?: string
  /** The copy under the pointer while dragging. */
  follow?: boolean
  /** Fills its slot of "Em foco". Default: compact cards that are not the drag copy. */
  docked?: boolean
  /** The plain card (no glass), for lists outside the bank and "Em foco" (the step detail). */
  plain?: boolean
}

function stop(event: MouseEvent | PointerEvent) {
  event.stopPropagation()
}

/**
 * A step. In the bank (and while dragged) it is a balloon of the homepage glass, a rounded square a little wider
 * than tall, with the "done" circle on its rim. In a slot of "Em foco" it fills the slot (`docked`), with the circle
 * beside the text. `plain` is the card without glass.
 */
export function MiniTaskCard({
  miniTask,
  color,
  onToggleDone,
  compact,
  className,
  deadline,
  photoCount = 0,
  motionKey,
  follow,
  docked = compact && !follow,
  plain,
}: MiniTaskCardProps) {
  const showDeadline = deadline && !miniTask.done
  const theme = useBalloonTheme()

  const checkbox = (onRim: boolean) => (
    <Checkbox
      className={cn('shrink-0 rounded-full border-2 bg-background', onRim && 'absolute right-4 bottom-1 z-[2] size-5 shadow-sm')}
      style={{ borderColor: color }}
      checked={miniTask.done}
      onCheckedChange={onToggleDone}
      onClick={stop}
      onPointerDown={stop}
      aria-label={miniTask.done ? 'Marcar como não feita' : 'Marcar como feita'}
    />
  )

  const text = (clampLines: boolean, centered: boolean, mutedPhotos: boolean): ReactNode => (
    <span className={cn('block min-w-0 flex-1 break-words', miniTask.done && 'line-through')}>
      <span className={cn('block', clampLines && 'line-clamp-2')} title={miniTask.text}>
        {hasExactMinutes(miniTask.scheduledTime) && (
          <span className="mr-1.5 font-semibold tabular-nums">{miniTask.scheduledTime}</span>
        )}
        {miniTask.text}
      </span>
      {(showDeadline || photoCount > 0) && (
        <span className={cn('mt-0.5 flex flex-wrap items-center gap-1 [&_svg]:size-3', centered && 'justify-center')}>
          {showDeadline && (
            <span
              className={cn(
                'inline-flex items-center gap-0.5 rounded px-1 py-px text-[10px] font-semibold [text-shadow:none]',
                deadline.level === 'overdue' ? 'bg-destructive text-white' : 'bg-amber-200 text-amber-950',
              )}
            >
              <AlarmClockIcon />
              {deadline.label}
            </span>
          )}
          {photoCount > 0 && (
            <span
              className={cn('inline-flex items-center gap-0.5 text-[10px]', mutedPhotos && 'text-muted-foreground')}
              title={photoCount === 1 ? '1 foto' : `${photoCount} fotos`}
              aria-label={photoCount === 1 ? '1 foto' : `${photoCount} fotos`}
            >
              <ImageIcon />
              {photoCount}
            </span>
          )}
        </span>
      )}
    </span>
  )

  if (plain) {
    return (
      <div
        className={cn(
          'flex items-center gap-2 rounded-lg border-2 bg-card text-card-foreground shadow-sm transition-opacity',
          compact ? 'px-2 py-1 text-xs' : 'w-44 px-3 py-2 text-sm',
          miniTask.done && 'opacity-40',
          className,
        )}
        style={{ borderColor: color, backgroundColor: `color-mix(in srgb, ${color} 12%, var(--card))` }}
      >
        {checkbox(false)}
        {text(false, false, true)}
      </div>
    )
  }

  const balloon = !docked
  return (
    <div className={cn('relative transition-opacity', balloon ? 'w-fit' : 'w-full', miniTask.done && 'opacity-40', className)}>
      <GlassBubble
        color={color}
        seedKey={miniTask.id}
        motionKey={motionKey}
        follow={follow}
        followFromSlot={follow && miniTask.scheduledDate !== undefined}
        docked={docked}
        className={balloon ? (compact ? 'px-6' : 'px-7') : 'min-h-10 w-full px-3 py-2'}
        // Size and text from the balloon theme (admin); the drag copy is a little smaller.
        style={
          balloon
            ? {
                width: theme.shape.stepWidth * (compact ? 0.85 : 1),
                height: theme.shape.stepHeight * (compact ? 0.85 : 1),
                fontSize: theme.text.stepSize * (compact ? 0.9 : 1),
              }
            : { fontSize: Math.max(10, theme.text.stepSize - 1) }
        }
        contentClassName="bubble-text flex items-center gap-2"
      >
        {checkbox(false)}
        {text(balloon, false, false)}
      </GlassBubble>
    </div>
  )
}
