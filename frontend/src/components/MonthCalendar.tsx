import { useState } from 'react'
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { monthGrid, weekKeyOf, weekRangeOf } from '@/models/completed'

const WEEKDAYS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'] // Monday first
const MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

function todayKey(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

interface MonthCalendarProps {
  /** `week`: a click picks the week of the day (the key is its Monday). `day`: a click picks the day. */
  mode: 'week' | 'day'
  /** The week (Monday) or the day picked now, `YYYY-MM-DD`. */
  selected: string
  onSelect: (key: string) => void
  /** Days with a dot (for example, days with a step done). */
  markedDays?: Set<string>
  /** Shown after the name of a marked day for screen readers ("com tarefas concluídas"). */
  markedLabel?: string
  className?: string
}

/** A month (Monday first) to pick a week or a day; nothing after today (or this week) can be picked. */
export function MonthCalendar({ mode, selected, onSelect, markedDays, markedLabel, className }: MonthCalendarProps) {
  const start = new Date(`${selected}T12:00:00`)
  const [month, setMonth] = useState({ year: start.getFullYear(), month: start.getMonth() })
  const today = todayKey()
  const currentWeek = weekKeyOf(new Date())
  const now = new Date()
  const isLatestMonth = month.year > now.getFullYear() || (month.year === now.getFullYear() && month.month >= now.getMonth())
  const weeks = monthGrid(month.year, month.month)

  function moveMonth(delta: number) {
    setMonth(({ year, month: current }) => {
      const date = new Date(year, current + delta, 1)
      return { year: date.getFullYear(), month: date.getMonth() }
    })
  }

  return (
    <div className={cn('flex flex-col', className)}>
      <div className="mb-2 flex items-center justify-between">
        <Button variant="ghost" size="icon-sm" onClick={() => moveMonth(-1)} aria-label="Mês anterior">
          <ChevronLeftIcon />
        </Button>
        <span className="text-sm font-medium" aria-live="polite">
          {MONTHS[month.month]} {month.year}
        </span>
        <Button variant="ghost" size="icon-sm" onClick={() => moveMonth(1)} disabled={isLatestMonth} aria-label="Próximo mês">
          <ChevronRightIcon />
        </Button>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] text-muted-foreground">
        {WEEKDAYS.map((weekday, index) => (
          <span key={index} className="py-1">
            {weekday}
          </span>
        ))}
      </div>
      <div className="flex flex-col gap-0.5" role="grid" aria-label={mode === 'week' ? 'Escolha uma semana' : 'Escolha um dia'}>
        {weeks.map((week) => {
          const weekKey = week[0].key
          const weekSelected = mode === 'week' && weekKey === selected
          return (
            <div
              key={weekKey}
              role="row"
              className={cn('grid grid-cols-7 rounded-md', weekSelected && 'bg-primary text-primary-foreground')}
            >
              {week.map((day) => {
                const daySelected = mode === 'day' && day.key === selected
                const isSelected = weekSelected || daySelected
                const disabled = mode === 'week' ? weekKey > currentWeek : day.key > today
                const marked = markedDays?.has(day.key) ?? false
                return (
                  <button
                    key={day.key}
                    type="button"
                    role="gridcell"
                    disabled={disabled}
                    onClick={() => onSelect(mode === 'week' ? weekKey : day.key)}
                    aria-label={
                      (mode === 'week' ? `Semana de ${weekRangeOf(weekKey)}` : day.key.split('-').reverse().join('/')) +
                      (marked && markedLabel ? `, ${markedLabel}` : '')
                    }
                    aria-selected={isSelected}
                    className={cn(
                      'relative grid h-8 place-content-center rounded-md text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30',
                      daySelected && 'bg-primary text-primary-foreground',
                      !isSelected && 'hover:bg-muted',
                      !day.inMonth && !isSelected && 'text-muted-foreground/60',
                      day.key === today && 'font-bold underline underline-offset-2',
                    )}
                  >
                    {day.day}
                    {marked && (
                      <span
                        aria-hidden
                        className={cn(
                          'absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full',
                          isSelected ? 'bg-primary-foreground' : 'bg-primary',
                        )}
                      />
                    )}
                  </button>
                )
              })}
            </div>
          )
        })}
      </div>
    </div>
  )
}
