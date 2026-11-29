import { useState } from 'react'
import { Popover } from 'radix-ui'
import { CalendarDaysIcon, ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { shiftWeek, weekKeyOf, weekLabelOf, weekRangeOf } from '@/models/completed'
import { MonthCalendar } from './MonthCalendar'

interface CompletedWeekPickerProps {
  /** Monday of the week shown, `YYYY-MM-DD`. */
  weekKey: string
  onChange: (weekKey: string) => void
  /** Days with some step done (`YYYY-MM-DD`): a dot in the calendar. */
  doneDays: Set<string>
  /**
   * True where the calendar is already open beside the list (wide screens): the middle button then only names
   * the week. Otherwise it opens the calendar in a popover.
   */
  calendarBeside?: boolean
}

/** ‹ week › and, on small screens, a month calendar to jump to any week. Weeks after the current one are not offered. */
export function CompletedWeekPicker({ weekKey, onChange, doneDays, calendarBeside = false }: CompletedWeekPickerProps) {
  const now = new Date()
  const currentWeek = weekKeyOf(now)
  const label = weekLabelOf(weekKey, now)
  const range = weekRangeOf(weekKey, now)
  const [open, setOpen] = useState(false)
  const text = label === range ? range : `${label} · ${range}`

  return (
    <div className="flex items-center gap-1">
      <Button variant="ghost" size="icon-sm" onClick={() => onChange(shiftWeek(weekKey, -1))} aria-label="Semana anterior" title="Semana anterior">
        <ChevronLeftIcon />
      </Button>
      {calendarBeside ? (
        <p className="min-w-0 flex-1 truncate text-center text-sm font-medium" aria-live="polite">
          {text}
        </p>
      ) : (
        <Popover.Root open={open} onOpenChange={setOpen}>
          <Popover.Trigger asChild>
            <Button variant="outline" size="sm" className="min-w-0 flex-1 justify-center" title="Escolher a semana no calendário">
              <CalendarDaysIcon />
              <span className="truncate">{text}</span>
            </Button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="center"
              sideOffset={6}
              className="z-50 w-72 rounded-lg bg-popover p-3 text-popover-foreground shadow-md ring-1 ring-foreground/10"
            >
              <MonthCalendar
                mode="week"
                selected={weekKey}
                markedDays={doneDays}
                markedLabel="com tarefas concluídas"
                onSelect={(key) => {
                  onChange(key)
                  setOpen(false)
                }}
              />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => onChange(shiftWeek(weekKey, 1))}
        disabled={weekKey >= currentWeek}
        aria-label="Próxima semana"
        title="Próxima semana"
      >
        <ChevronRightIcon />
      </Button>
      {weekKey !== currentWeek && (
        <Button variant="link" size="sm" className={cn('px-1')} onClick={() => onChange(currentWeek)}>
          Esta semana
        </Button>
      )}
    </div>
  )
}
