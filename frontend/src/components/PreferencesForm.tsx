import { useState } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { usePreferences } from '@/controllers/usePreferences'
import { useTheme } from '@/controllers/useTheme'
import type { ThemeChoice } from '@/models/theme'
import { MAX_FOCUS_DAYS, MIN_FOCUS_DAYS } from '@/models/focus'
import { MAX_DAILY_GOAL, MAX_DAY_START_HOUR, MIN_DAILY_GOAL, type PreferencesChange } from '@/models/preferences'

const SELECT_CLASS =
  'h-8 rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'

function range(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, index) => from + index)
}

/**
 * "Preferências" (P2): how the app behaves for this person. Each change shows at once and is saved in the account
 * (the theme stays in this browser).
 */
export function PreferencesForm({ className }: { className?: string }) {
  const { preferences, update } = usePreferences()
  const { theme, setTheme } = useTheme()
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)

  async function change(next: PreferencesChange) {
    setStatus({ ok: true, text: 'Salvando…' })
    const result = await update(next)
    setStatus(result.ok ? { ok: true, text: 'Salvo.' } : { ok: false, text: result.message })
  }

  return (
    <section className={className}>
      <h3 className="font-heading font-medium">Preferências</h3>

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="pref-theme">Tema</Label>
          <select
            id="pref-theme"
            value={theme}
            onChange={(event) => {
              setTheme(event.target.value as ThemeChoice)
              setStatus({ ok: true, text: 'Salvo.' })
            }}
            className={SELECT_CLASS}
          >
            <option value="light">Claro</option>
            <option value="dark">Escuro</option>
            <option value="system">Igual ao sistema</option>
          </select>
        </div>
        <p className="text-xs text-muted-foreground">Vale para este navegador. A página de entrada continua clara.</p>
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="pref-focus-days">Dias no “Em foco”</Label>
          <select
            id="pref-focus-days"
            value={preferences.focusDays}
            onChange={(event) => void change({ focusDays: Number(event.target.value) })}
            className={SELECT_CLASS}
          >
            {range(MIN_FOCUS_DAYS, MAX_FOCUS_DAYS).map((days) => (
              <option key={days} value={days}>
                {days === 1 ? '1 dia' : `${days} dias`}
              </option>
            ))}
          </select>
        </div>
        <p className="text-xs text-muted-foreground">Quantos dias o “Em foco” mostra ao abrir a visão geral.</p>
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="pref-day-start">O dia começa às</Label>
          <select
            id="pref-day-start"
            value={preferences.dayStartHour}
            onChange={(event) => void change({ dayStartHour: Number(event.target.value) })}
            className={SELECT_CLASS}
          >
            {range(0, MAX_DAY_START_HOUR).map((hour) => (
              <option key={hour} value={hour}>
                {`${String(hour).padStart(2, '0')}:00`}
              </option>
            ))}
          </select>
        </div>
        <p className="text-xs text-muted-foreground">
          A grade do “Em foco” começa nessa hora. As horas antes dela ficam recolhidas numa linha só.
        </p>
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="pref-goal">Meta do dia</Label>
          <select
            id="pref-goal"
            value={preferences.dailyGoal ?? 0}
            onChange={(event) => {
              const value = Number(event.target.value)
              void change({ dailyGoal: value === 0 ? null : value })
            }}
            className={SELECT_CLASS}
          >
            <option value={0}>Sem meta</option>
            {range(MIN_DAILY_GOAL, MAX_DAILY_GOAL).map((goal) => (
              <option key={goal} value={goal}>
                {goal === 1 ? '1 tarefa' : `${goal} tarefas`}
              </option>
            ))}
          </select>
        </div>
        <p className="text-xs text-muted-foreground">Quantas tarefas escolher por dia (a mesma da tela de escolher).</p>
      </div>

      <label className="flex cursor-pointer items-start gap-2 text-sm">
        <Checkbox
          className="mt-0.5"
          checked={!preferences.photoPromptOff}
          onCheckedChange={(checked) => void change({ photoPromptOff: checked !== true })}
        />
        <span>
          Sugerir foto ao concluir
          <span className="block text-xs text-muted-foreground">
            Ao marcar um passo sem foto como feito, pergunta se quer enviar uma.
          </span>
        </span>
      </label>

      {status && (
        <p role="status" className={status.ok ? 'text-xs text-muted-foreground' : 'text-xs text-destructive'}>
          {status.text}
        </p>
      )}
    </section>
  )
}
