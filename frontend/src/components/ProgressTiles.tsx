import { useMemo, type ReactNode } from 'react'
import { ArrowDownIcon, ArrowUpIcon, MinusIcon } from 'lucide-react'
import { useTasks } from '@/controllers/useTasks'
import { cn } from '@/lib/utils'
import { progressStats } from '@/models/stats'

/**
 * "Seu progresso" in the profile: four stat tiles (no chart: each one is a single number). The week tile compares
 * with last week, with an arrow and words, never color alone.
 */
export function ProgressTiles() {
  const { loading, loadFailed, miniTasks, getMainTask } = useTasks()
  const stats = useMemo(() => progressStats(miniTasks, getMainTask), [miniTasks, getMainTask])
  if (loading || loadFailed) return null

  const onTimePercent = stats.onTime.total === 0 ? null : Math.round((stats.onTime.done / stats.onTime.total) * 100)
  const difference = stats.thisWeek - stats.lastWeek

  return (
    <section className="w-full" aria-label="Seu progresso">
      <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-3">
        <Tile label="Concluídas esta semana" value={String(stats.thisWeek)}>
          <WeekDelta difference={difference} />
        </Tile>
        <Tile label="No prazo" value={onTimePercent === null ? '—' : `${onTimePercent}%`}>
          {stats.onTime.total === 0
            ? 'Nenhum passo com prazo concluído'
            : `${stats.onTime.done} de ${stats.onTime.total} com prazo`}
        </Tile>
        <Tile label="Dias seguidos" value={String(stats.streak)}>
          {stats.bestStreak > 0 ? `Recorde: ${stats.bestStreak} ${stats.bestStreak === 1 ? 'dia' : 'dias'}` : 'Conclua um passo hoje'}
        </Tile>
        <Tile label="Concluídas no total" value={String(stats.total)}>
          {stats.total === 1 ? 'passo feito' : 'passos feitos'}
        </Tile>
      </dl>
    </section>
  )
}

function Tile({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg border bg-card px-3 py-2.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-heading text-2xl font-semibold tabular-nums">{value}</dd>
      <dd className="text-xs text-muted-foreground">{children}</dd>
    </div>
  )
}

/** "+2 vs semana passada" with an arrow: more done is good, so up is green and down is red (and always with words). */
function WeekDelta({ difference }: { difference: number }) {
  const Icon = difference > 0 ? ArrowUpIcon : difference < 0 ? ArrowDownIcon : MinusIcon
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 [&_svg]:size-3',
        difference > 0 && 'text-emerald-700 dark:text-emerald-400',
        difference < 0 && 'text-red-700 dark:text-red-400',
      )}
    >
      <Icon aria-hidden />
      {difference === 0 ? 'igual à semana passada' : `${difference > 0 ? '+' : '−'}${Math.abs(difference)} vs semana passada`}
    </span>
  )
}
