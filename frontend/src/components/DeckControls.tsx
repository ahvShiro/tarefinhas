import { useState } from 'react'
import { Popover } from 'radix-ui'
import { FilterIcon, MinusIcon, PlusIcon, TargetIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { usePreferences } from '@/controllers/usePreferences'
import { useToast } from '@/controllers/useToast'
import { cn } from '@/lib/utils'
import { EFFORT_LABELS, EFFORTS, type Effort, type MainTask } from '@/models/mainTask'
import { MAX_DAILY_GOAL, MIN_DAILY_GOAL } from '@/models/preferences'
import { EMPTY_DECK_FILTER, hasDeckFilter, type DeckFilter } from '@/models/suggestion'
import { searchWords, matchesAll } from '@/models/text'

/**
 * "Meta do dia": how many tasks the person wants for today, with − and +, and how many are in today's plan.
 * Saved in the account; the same goal every day. The number changes at once; a refusal puts it back and says why.
 */
export function DailyGoal({ picked }: { picked: number }) {
  const { preferences, update } = usePreferences()
  const { toast } = useToast()
  const goal = preferences.dailyGoal

  function setGoal(dailyGoal: number | null) {
    void update({ dailyGoal }).then((result) => {
      if (!result.ok) toast(result.message, 'error')
    })
  }

  if (goal === null) {
    return (
      <Button variant="ghost" size="sm" onClick={() => setGoal(3)}>
        <TargetIcon />
        Definir meta do dia
      </Button>
    )
  }

  const reached = picked >= goal
  return (
    <div className="flex items-center gap-2 text-xs">
      <TargetIcon className={cn('size-4', reached ? 'text-emerald-600' : 'text-muted-foreground')} />
      <span className="text-muted-foreground">Meta do dia</span>
      <div className="flex items-center rounded-md border">
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={() => setGoal(Math.max(MIN_DAILY_GOAL, goal - 1))}
          disabled={goal <= MIN_DAILY_GOAL}
          aria-label="Diminuir a meta"
        >
          <MinusIcon />
        </Button>
        <span className="w-6 text-center font-semibold tabular-nums" aria-live="polite">
          {goal}
        </span>
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={() => setGoal(Math.min(MAX_DAILY_GOAL, goal + 1))}
          disabled={goal >= MAX_DAILY_GOAL}
          aria-label="Aumentar a meta"
        >
          <PlusIcon />
        </Button>
      </div>
      <div
        role="progressbar"
        aria-label="Escolhidas para hoje"
        aria-valuemin={0}
        aria-valuemax={goal}
        aria-valuenow={Math.min(picked, goal)}
        className="h-1.5 w-20 overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn('h-full rounded-full transition-[width] duration-300', reached ? 'bg-emerald-500' : 'bg-primary')}
          style={{ width: `${Math.min(100, (picked / goal) * 100)}%` }}
        />
      </div>
      <span className={cn('tabular-nums', reached && 'font-semibold text-emerald-700 dark:text-emerald-400')}>
        {reached ? `Meta atingida (${picked}/${goal})` : `${picked}/${goal}`}
      </span>
      <Button
        variant="ghost"
        size="icon-xs"
        onClick={() => setGoal(null)}
        aria-label="Tirar a meta do dia"
        title="Tirar a meta"
      >
        <XIcon />
      </Button>
    </div>
  )
}

/** "Filtrar baralho ▾": by effort and by MainTask (with search). Empty means everything. */
export function DeckFilterControl({
  filter,
  onChange,
  tasks,
}: {
  filter: DeckFilter
  onChange: (filter: DeckFilter) => void
  /** MainTasks that have steps to suggest, with how many. */
  tasks: { mainTask: MainTask; count: number }[]
}) {
  const [query, setQuery] = useState('')
  const words = searchWords(query)
  const visible = tasks.filter(({ mainTask }) => matchesAll(mainTask.name, words))
  const active = hasDeckFilter(filter)
  const count = filter.efforts.length + filter.mainTaskIds.length

  function toggleEffort(effort: Effort) {
    onChange({
      ...filter,
      efforts: filter.efforts.includes(effort) ? filter.efforts.filter((item) => item !== effort) : [...filter.efforts, effort],
    })
  }

  function toggleTask(id: string) {
    onChange({
      ...filter,
      mainTaskIds: filter.mainTaskIds.includes(id)
        ? filter.mainTaskIds.filter((item) => item !== id)
        : [...filter.mainTaskIds, id],
    })
  }

  return (
    <div className="flex items-center gap-1">
      <Popover.Root onOpenChange={(open) => !open && setQuery('')}>
        <Popover.Trigger asChild>
          <Button variant={active ? 'default' : 'outline'} size="sm">
            <FilterIcon />
            {active ? `Filtro (${count})` : 'Filtrar baralho'}
          </Button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={4}
            className="z-50 flex w-72 flex-col gap-3 rounded-lg bg-popover p-3 text-popover-foreground shadow-md ring-1 ring-foreground/10"
          >
            <fieldset className="flex flex-col gap-1.5">
              <legend className="mb-1 text-xs font-medium text-muted-foreground">Esforço</legend>
              <div className="flex gap-1.5">
                {EFFORTS.map((effort) => (
                  <Button
                    key={effort}
                    size="sm"
                    variant={filter.efforts.includes(effort) ? 'default' : 'outline'}
                    aria-pressed={filter.efforts.includes(effort)}
                    onClick={() => toggleEffort(effort)}
                  >
                    {EFFORT_LABELS[effort]}
                  </Button>
                ))}
              </div>
            </fieldset>
            <fieldset className="flex flex-col gap-1.5">
              <legend className="mb-1 text-xs font-medium text-muted-foreground">Tarefas</legend>
              {tasks.length > 6 && (
                <Input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Buscar tarefa"
                  className="h-8"
                />
              )}
              {visible.length === 0 ? (
                <p className="text-xs text-muted-foreground">Nenhuma tarefa.</p>
              ) : (
                <ul className="flex max-h-48 flex-col overflow-y-auto">
                  {visible.map(({ mainTask, count: steps }) => (
                    <li key={mainTask.id}>
                      <label className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-sm hover:bg-accent">
                        <Checkbox
                          checked={filter.mainTaskIds.includes(mainTask.id)}
                          onCheckedChange={() => toggleTask(mainTask.id)}
                        />
                        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: mainTask.color }} />
                        <span className="min-w-0 flex-1 truncate">{mainTask.name}</span>
                        <span className="text-xs text-muted-foreground">{steps}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </fieldset>
            {active && (
              <Button variant="ghost" size="sm" className="self-start" onClick={() => onChange(EMPTY_DECK_FILTER)}>
                Limpar filtro
              </Button>
            )}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {active && (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => onChange(EMPTY_DECK_FILTER)}
          aria-label="Limpar o filtro do baralho"
          title="Limpar filtro"
        >
          <XIcon />
        </Button>
      )}
    </div>
  )
}
