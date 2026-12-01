import { useMemo, useState, type ReactNode } from 'react'
import { ArrowLeftIcon, FlaskConicalIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useProgressTheme } from '@/controllers/progressThemeStore'
import { useTasks } from '@/controllers/useTasks'
import { cn } from '@/lib/utils'
import {
  bubbleColorsOf,
  cycleKeyOf,
  cycleOf,
  cycleShortLabelOf,
  memoryKeys,
  type Cycle,
} from '@/models/progressCycle'
import { progressStats } from '@/models/stats'
import { MonthSpiral } from './MonthSpiral'
import { sampleData } from './progressSample'
import { ProgressBubble } from './ProgressBubble'
import { WeekPanel } from './WeekPanel'

/**
 * The "Progresso" tab: the spiral of the month (a cycle of 4 or 5 weeks), its numbers, and the "Memórias" (the
 * months before, one bubble each). Clicking a memory shows its spiral; clicking a week opens its panel.
 */
export function ProgressSection() {
  const tasks = useTasks()
  const [now] = useState(() => new Date())
  // "Ver exemplo" (development only): made-up full months instead of the person's steps, to see how it looks.
  const [example, setExample] = useState(false)
  const sample = useMemo(() => (example ? sampleData(now) : null), [example, now])
  const { miniTasks, getMainTask } = sample ?? tasks
  const currentKey = cycleKeyOf(now)
  const [shownKey, setShownKey] = useState(currentKey)
  const [openWeek, setOpenWeek] = useState<number | null>(null)

  const cycle = useMemo(() => cycleOf(shownKey, miniTasks, getMainTask, now), [shownKey, miniTasks, getMainTask, now])
  const memories = useMemo(
    () => memoryKeys(miniTasks, getMainTask, now).map((key) => cycleOf(key, miniTasks, getMainTask, now)),
    [miniTasks, getMainTask, now],
  )
  const streak = useMemo(() => progressStats(miniTasks, getMainTask, now).streak, [miniTasks, getMainTask, now])

  if (tasks.loading || tasks.loadFailed) return null

  function show(key: string) {
    setShownKey(key)
    setOpenWeek(null)
  }

  const exampleButton = import.meta.env.DEV && (
    <Button
      variant={example ? 'default' : 'outline'}
      size="sm"
      aria-pressed={example}
      onClick={() => {
        setExample(!example)
        show(currentKey)
      }}
      title="Só no servidor de desenvolvimento: troca os seus passos por meses de mentira, cheios, para ver como fica."
    >
      <FlaskConicalIcon />
      {example ? 'Voltar aos meus dados' : 'Ver exemplo'}
    </Button>
  )

  return (
    <ProgressView
      cycle={cycle}
      memories={memories}
      streak={cycle.current ? streak : null}
      onBack={cycle.current ? undefined : () => show(currentKey)}
      onPickMemory={show}
      selectedWeek={openWeek}
      onPickWeek={setOpenWeek}
      tools={exampleButton || undefined}
      note={example ? 'Exemplo com dados de mentira: nada aqui é seu nem fica salvo.' : undefined}
      panel={
        <WeekPanel
          weeks={cycle.weeks}
          miniTasks={miniTasks}
          getMainTask={getMainTask}
          index={openWeek}
          onIndexChange={setOpenWeek}
          onClose={() => setOpenWeek(null)}
        />
      }
    />
  )
}

interface ProgressViewProps {
  cycle: Cycle
  memories: Cycle[]
  /** Days in a row up to today: only for the current month. */
  streak: number | null
  /** Back to the current month, when a memory is shown. */
  onBack?: () => void
  onPickMemory: (key: string) => void
  selectedWeek: number | null
  onPickWeek: (index: number) => void
  panel?: ReactNode
  /** Buttons beside the numbers. */
  tools?: ReactNode
  /** A warning line under the title (the example). */
  note?: string
}

/** What the tab shows, without loading anything: the admin preview uses it with sample data. */
export function ProgressView({
  cycle,
  memories,
  streak,
  onBack,
  onPickMemory,
  selectedWeek,
  onPickWeek,
  panel,
  tools,
  note,
}: ProgressViewProps) {
  const onTime = cycle.onTime.total === 0 ? '—' : `${Math.round((cycle.onTime.done / cycle.onTime.total) * 100)}%`
  return (
    <section className="flex flex-col gap-4" aria-label="Seu progresso">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="flex items-center gap-2">
          {onBack && (
            <Button variant="ghost" size="icon-sm" onClick={onBack} aria-label="Voltar ao mês atual" title="Voltar ao mês atual">
              <ArrowLeftIcon />
            </Button>
          )}
          <div>
            <h3 className="font-display text-2xl font-semibold tracking-[-0.02em]">{cycle.label}</h3>
            <p className="text-xs text-muted-foreground">
              {cycle.current ? 'Ciclo atual: as semanas deste mês.' : 'Memória: um ciclo fechado.'} Clique numa semana para ver o que foi feito.
            </p>
            {note && <p className="text-xs font-medium text-amber-700 dark:text-amber-400">{note}</p>}
          </div>
        </div>
        <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <Figure label="passos no mês" value={String(cycle.total)} />
          <Figure label="no prazo" value={onTime} />
          <Figure label="dias ativos" value={String(cycle.activeDays)} />
          {streak !== null && <Figure label={streak === 1 ? 'dia seguido' : 'dias seguidos'} value={String(streak)} />}
        </dl>
        {tools}
      </header>

      <MonthSpiral cycle={cycle} selectedWeek={selectedWeek} onPickWeek={onPickWeek} />
      <p className="text-center text-xs text-muted-foreground">
        Tamanho da bolha: passos da semana · cores: as tarefas em que você mais trabalhou · pontos: os dias
      </p>

      {memories.length > 0 && <Memories memories={memories} shownKey={cycle.key} onPick={onPickMemory} />}
      {panel}
    </section>
  )
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dd className="font-heading text-lg font-semibold tabular-nums">{value}</dd>
      <dt className="text-muted-foreground">{label}</dt>
    </div>
  )
}

/** The months before, one bubble each (size by its steps, colors of its main tasks), newest first. */
function Memories({ memories, shownKey, onPick }: { memories: Cycle[]; shownKey: string; onPick: (key: string) => void }) {
  const theme = useProgressTheme()
  const most = Math.max(1, ...memories.map((memory) => memory.total))
  return (
    <section className="flex flex-col gap-2 border-t pt-4" aria-label="Memórias">
      <h3 className="font-display text-lg font-semibold">Memórias</h3>
      <p className="text-xs text-muted-foreground">Cada mês fechado vira uma bolha. Clique para ver a espiral dele.</p>
      <ul className="flex gap-6 overflow-x-auto overflow-y-hidden px-1 pt-2 pb-3">
        {memories.map((memory) => {
          const colors = bubbleColorsOf(memory.tasks)
          const size = theme.bubbles.memorySize * (0.45 + 0.55 * Math.sqrt(memory.total / most))
          const shown = memory.key === shownKey
          return (
            <li key={memory.key} className="shrink-0">
              <button
                type="button"
                onClick={() => onPick(memory.key)}
                aria-pressed={shown}
                className="flex cursor-pointer flex-col items-center gap-2 rounded-xl p-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="grid place-content-center" style={{ width: theme.bubbles.memorySize, height: theme.bubbles.memorySize }}>
                  {colors && <ProgressBubble colors={colors} size={size} seedKey={`memory-${memory.key}`} />}
                </span>
                <span className={cn('font-display text-base font-semibold', shown && 'underline underline-offset-4')}>
                  {cycleShortLabelOf(memory.key)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {memory.total} {memory.total === 1 ? 'passo' : 'passos'}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
