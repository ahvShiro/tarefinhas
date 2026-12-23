import { useMemo, useState } from 'react'
import { AlarmClockIcon, FileDownIcon, InfoIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { useBankHistory } from '@/controllers/useBankHistory'
import { downloadBlob, textFile } from '@/lib/download'
import { bankDayFileName, bankDayGroups, endOfDay, isExactDay } from '@/models/bankHistory'
import { groupsAsText } from '@/models/exportTasks'
import { EFFORT_LABELS } from '@/models/mainTask'
import { formatDay } from '@/models/stepAttachment'
import { MonthCalendar } from './MonthCalendar'

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/** "sexta, 27/11/2026" */
function dayName(key: string): string {
  const date = new Date(`${key}T12:00:00`)
  return `${WEEKDAYS[date.getDay()]}, ${key.split('-').reverse().join('/')}`
}

/**
 * "Histórico" (B8): the task bank as it was at the end of a past day, picked in the calendar, from the API (the step
 * events). Days before the history started are guessed, and the screen says so. Texts, names and deadlines are the
 * current ones. "Esconder fora do prazo" leaves out tasks already late that day; "Exportar este dia" respects it.
 */
export function BankHistorySection() {
  const [day, setDay] = useState(() => {
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    return dayKey(yesterday)
  })
  const [hideOverdue, setHideOverdue] = useState(false)
  const { loading, error, history } = useBankHistory(day)
  const groups = useMemo(
    () => (history ? bankDayGroups(history.mainTasks, history.miniTasks, day, hideOverdue) : []),
    [history, day, hideOverdue],
  )
  const stepCount = groups.reduce((total, group) => total + group.steps.length, 0)
  const reference = endOfDay(day)
  const exact = history === undefined || isExactDay(day, history.exactSince)

  function exportDay() {
    const title = `Meu banco de tarefas (Tarefinhas) no fim de ${dayName(day)}${exact ? '' : ', aproximado'}${hideOverdue ? ', sem as fora do prazo' : ''}`
    downloadBlob(textFile(groupsAsText(title, groups, reference)), bankDayFileName(day))
  }

  return (
    <section className="flex w-full flex-col gap-3 lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start lg:gap-6">
      <div className="rounded-lg border bg-card p-3">
        <MonthCalendar key={day.slice(0, 7)} mode="day" selected={day} onSelect={setDay} />
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="text-sm font-medium first-letter:uppercase" aria-live="polite">
            Banco no fim de {dayName(day)}
          </p>
          <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
            <Checkbox checked={hideOverdue} onCheckedChange={(checked) => setHideOverdue(checked === true)} />
            Esconder fora do prazo
          </label>
          <Button variant="outline" size="sm" className="ml-auto" onClick={exportDay} disabled={loading || error !== null}>
            <FileDownIcon />
            Exportar este dia
          </Button>
        </div>
        {history && (
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground [&_svg]:mt-px [&_svg]:size-3.5 [&_svg]:shrink-0">
            <InfoIcon />
            {exact
              ? 'Os passos que estavam no banco no fim do dia, inclusive os excluídos depois. Textos, nomes e prazos aparecem como estão hoje.'
              : `Aproximado: o histórico exato começou em ${formatDay(history.exactSince ?? '')}. Antes disso, mostra os passos que já existiam e não estavam concluídos, sem saber se algum estava agendado para um dia.`}
          </p>
        )}
        {loading ? (
          <p className="text-sm text-muted-foreground">Carregando…</p>
        ) : error !== null ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : groups.length === 0 ? (
          <p className="py-2 text-center text-sm text-muted-foreground">O banco estava vazio nesse dia.</p>
        ) : (
          <>
            <p className="text-xs text-muted-foreground">
              {groups.length === 1 ? '1 tarefa' : `${groups.length} tarefas`},{' '}
              {stepCount === 1 ? '1 passo' : `${stepCount} passos`}
            </p>
            <div className="grid gap-3 xl:grid-cols-2">
              {groups.map((group) => (
                <div key={group.mainTask.id} className="flex flex-col gap-1.5 rounded-lg border bg-card p-3">
                  <p className="flex items-center gap-1.5 text-sm font-semibold">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: group.mainTask.color }} />
                    <span className="min-w-0 flex-1 truncate">{group.mainTask.name}</span>
                  </p>
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground [&_svg]:size-3">
                    <span>Esforço: {EFFORT_LABELS[group.mainTask.effort]}</span>
                    {group.deadline ? (
                      <span
                        className={
                          group.overdue
                            ? 'inline-flex items-center gap-0.5 rounded bg-destructive px-1 py-px font-semibold text-white'
                            : undefined
                        }
                      >
                        {group.overdue && <AlarmClockIcon />}
                        Prazo: {formatDay(group.deadline.toISOString())}
                        {group.overdue && ' · já vencido nesse dia'}
                      </span>
                    ) : (
                      <span>Sem prazo</span>
                    )}
                  </p>
                  <ol className="flex list-decimal flex-col gap-0.5 pl-5 text-sm">
                    {group.steps.map((step) => (
                      <li key={step.id} className="break-words">
                        {step.text}
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  )
}
