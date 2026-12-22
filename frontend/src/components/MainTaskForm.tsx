import { useEffect, useState, type FormEvent } from 'react'
import { BookmarkPlusIcon, PipetteIcon, SparklesIcon, Undo2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { isPaletteColor, PALETTE } from '@/models/colors'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import type { CreateMainTaskResult } from '@/controllers/tasksContext'
import { useTaskTemplates } from '@/controllers/useTaskTemplates'
import { cn } from '@/lib/utils'
import { canSuggest, raiseLabel, raiseStep, type RaisedRange, type RaisedStep } from '@/models/effortSuggestion'
import { DEFAULT_EFFORT, EFFORT_LABELS, EFFORTS, MAX_DEADLINE_DAYS, MIN_DEADLINE_DAYS, type Effort } from '@/models/mainTask'
import type { MainTaskInput, MainTaskInputErrors } from '@/models/mainTaskInput'
import { templateFrom, type TaskTemplate } from '@/models/taskTemplate'
import { StepListEditor } from './StepListEditor'
import { newStep, type StepField } from './stepFields'
import { TemplatePicker } from './TemplatePicker'

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="text-xs text-destructive">
      {message}
    </p>
  )
}

/** "Sugestão" applied: the steps as they were and as they became, by step id. */
interface Suggestion {
  originals: Record<string, string>
  raised: Record<string, RaisedStep>
  /** Set when the task had no amount and the suggestion raised the effort instead: from which to which. */
  effort?: { from: Effort; to: Effort }
}

/** Raises the steps that have amounts. Null when none has. */
function suggest(steps: StepField[], effort: Effort): Suggestion | null {
  const originals: Record<string, string> = {}
  const raised: Record<string, RaisedStep> = {}
  for (const step of steps) {
    const result = raiseStep(step.text, effort)
    if (!result) continue
    originals[step.id] = step.text
    raised[step.id] = result
  }
  return Object.keys(raised).length === 0 ? null : { originals, raised }
}

/**
 * "Personalizada": a swatch after the 16 palette colors that opens the browser's own color picker (any color,
 * with the hex code). While no custom color is picked it shows a color wheel; once picked, that color.
 */
function CustomColorButton({ color, onPick }: { color?: string; onPick: (color: string) => void }) {
  const custom = color !== undefined && !isPaletteColor(color)
  return (
    <label
      title={custom ? `Cor personalizada ${color}` : 'Escolher outra cor'}
      className={cn(
        'relative grid size-7 cursor-pointer place-content-center rounded-full ring-offset-2 ring-offset-background has-focus-visible:ring-2 has-focus-visible:ring-ring',
        custom && 'ring-2 ring-foreground',
      )}
      style={{
        background: custom
          ? color
          : 'conic-gradient(#ef4444, #f59e0b, #84cc16, #10b981, #06b6d4, #3b82f6, #8b5cf6, #d946ef, #ef4444)',
      }}
    >
      <span className="grid size-4 place-content-center rounded-full bg-background/85 text-foreground [&_svg]:size-2.5">
        <PipetteIcon />
      </span>
      <input
        type="color"
        aria-label="Cor personalizada"
        value={custom ? color : '#6366f1'}
        onChange={(event) => onPick(event.target.value.toLowerCase())}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
    </label>
  )
}

/** What the form has so far, for the draft in the bank. */
export interface MainTaskFormDraft {
  name: string
  steps: StepField[]
  /** The color picked in the form, if any. */
  color?: string
}

interface MainTaskFormProps {
  onSubmit: (input: MainTaskInput) => Promise<CreateMainTaskResult>
  /** Called after a successful save (close the dialog or the panel). */
  onDone: () => void
  /** Called on every change of the name or the steps (the draft in the bank follows it). */
  onDraftChange?: (draft: MainTaskFormDraft) => void
  /** The color already shown for the task (the draft in the bank). The person can pick another one. */
  color?: string
  className?: string
}

/**
 * The "Nova tarefa" form: templates, name, description, steps, effort, deadline, "Salvar como modelo" and "Salvar".
 * Used by the dialog (phones, the pick screen) and by the side panel of the overview. It starts empty each time it
 * mounts, so the parents mount it when they open.
 */
export function MainTaskForm({ onSubmit, onDone, onDraftChange, color, className }: MainTaskFormProps) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [steps, setSteps] = useState<StepField[]>(() => [newStep()])
  const [deadlineDays, setDeadlineDays] = useState('')
  const [effort, setEffort] = useState<Effort>(DEFAULT_EFFORT)
  const [errors, setErrors] = useState<MainTaskInputErrors>({})
  const [submitting, setSubmitting] = useState(false)
  // Without a pick (the dialog), the app picks a free color when it saves.
  const [pickedColor, setPickedColor] = useState<string | undefined>(color)
  const { templates, loading: templatesLoading, loadError: templatesError, save: saveTemplate, remove: removeTemplate } =
    useTaskTemplates()
  const [savingTemplate, setSavingTemplate] = useState(false)
  // Answer to "Salvar como modelo", shown for a moment under the buttons.
  const [templateNote, setTemplateNote] = useState<{ text: string; error: boolean } | null>(null)
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null)

  // A step still showing the suggested text keeps its numbers colored; once edited, it is the person's text.
  const highlights: Record<string, RaisedRange[]> = {}
  for (const step of steps) {
    const raised = suggestion?.raised[step.id]
    if (raised && raised.text === step.text) highlights[step.id] = raised.ranges
  }
  // The effort raised by the suggestion, while the person keeps it.
  const raisedEffort = suggestion?.effort && suggestion.effort.to === effort ? suggestion.effort : undefined
  const suggestionShown = Object.keys(highlights).length > 0 || raisedEffort !== undefined
  const texts = steps.map((step) => step.text)
  const hasAmounts = canSuggest(texts)
  // Without amounts, the suggestion raises the effort one level: only when there is a step and room to go up.
  const nextEffort = EFFORTS[EFFORTS.indexOf(effort) + 1]
  const canRaiseEffort = !hasAmounts && nextEffort !== undefined && texts.some((text) => text.trim() !== '')
  const canRaise = suggestionShown || hasAmounts || canRaiseEffort

  function toggleSuggestion() {
    if (suggestionShown && suggestion) {
      // Back to the numbers of before, only in the steps the person did not change; and to the effort of before.
      setSteps(steps.map((step) => (highlights[step.id] ? { ...step, text: suggestion.originals[step.id] } : step)))
      if (raisedEffort) setEffort(raisedEffort.from)
      setSuggestion(null)
      return
    }
    if (canRaiseEffort) {
      setEffort(nextEffort)
      setSuggestion({ originals: {}, raised: {}, effort: { from: effort, to: nextEffort } })
      return
    }
    const next = suggest(steps, effort)
    if (!next) return
    setSteps(steps.map((step) => (next.raised[step.id] ? { ...step, text: next.raised[step.id].text } : step)))
    setSuggestion(next)
  }

  // Another effort while the suggestion shows: the raise follows it, from the numbers of before. A raised effort
  // that the person changes by hand is theirs: the suggestion ends.
  function changeEffort(next: Effort) {
    setEffort(next)
    if (raisedEffort) {
      if (next !== raisedEffort.to) setSuggestion(null)
      return
    }
    if (!suggestionShown || !suggestion) return
    const originals: Record<string, string> = {}
    const raised: Record<string, RaisedStep> = {}
    const nextSteps = steps.map((step) => {
      if (!highlights[step.id]) return step
      const original = suggestion.originals[step.id]
      const result = raiseStep(original, next)
      if (!result) return step
      originals[step.id] = original
      raised[step.id] = result
      return { ...step, text: result.text }
    })
    setSteps(nextSteps)
    setSuggestion({ originals, raised })
  }

  useEffect(() => {
    onDraftChange?.({ name, steps, color: pickedColor })
  }, [name, steps, pickedColor, onDraftChange])

  function applyTemplate(template: TaskTemplate) {
    setName(template.name)
    setDescription(template.description)
    setSteps(template.steps.map((text) => newStep(text)))
    setDeadlineDays(template.deadlineDays === undefined ? '' : String(template.deadlineDays))
    setEffort(template.effort)
    setSuggestion(null)
    setErrors({})
    setTemplateNote(null)
  }

  async function saveAsTemplate() {
    const template = templateFrom({ name, description, steps: steps.map((step) => step.text), effort, deadlineDays })
    if (!template) {
      setTemplateNote({ text: 'Para salvar um modelo, escreva o nome e pelo menos 1 passo.', error: true })
      return
    }
    setSavingTemplate(true)
    setTemplateNote(null)
    try {
      const result = await saveTemplate(template)
      setTemplateNote(
        result.ok ? { text: `Modelo “${template.name}” salvo.`, error: false } : { text: result.message, error: true },
      )
    } finally {
      setSavingTemplate(false)
    }
  }

  async function removeSavedTemplate(templateId: string) {
    const result = await removeTemplate(templateId)
    if (!result.ok) setTemplateNote({ text: result.message, error: true })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    try {
      const result = await onSubmit({
        name,
        description,
        steps: steps.map((step) => step.text),
        deadlineDays,
        effort,
        color: pickedColor,
      })
      if (!result.ok) {
        setErrors(result.errors)
        return
      }
      onDone()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <div>
        <TemplatePicker
          templates={templates}
          loading={templatesLoading}
          error={templatesError}
          onUse={applyTemplate}
          onRemove={removeSavedTemplate}
        />
      </div>

      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="main-task-name">Nome</Label>
          <Input
            id="main-task-name"
            autoFocus
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={Boolean(errors.name)}
            aria-describedby="main-task-name-error"
          />
          <FieldError id="main-task-name-error" message={errors.name} />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="main-task-description">Descrição</Label>
          <Textarea
            id="main-task-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            aria-invalid={Boolean(errors.description)}
            aria-describedby="main-task-description-error"
          />
          <FieldError id="main-task-description-error" message={errors.description} />
        </div>

        <fieldset className="flex flex-col gap-1.5" aria-describedby="main-task-steps-error">
          <legend className="mb-1.5 flex h-6 w-full items-center justify-between text-sm font-medium">
            Passos
            {canRaise && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={toggleSuggestion}
                title={
                  suggestionShown
                    ? raisedEffort
                      ? `Volta ao esforço ${EFFORT_LABELS[raisedEffort.from]}`
                      : 'Volta aos números de antes'
                    : canRaiseEffort
                      ? `Sobe o esforço para ${EFFORT_LABELS[nextEffort]}`
                      : `Aumenta um pouco as quantidades dos passos (${raiseLabel(effort)}, pelo esforço ${EFFORT_LABELS[effort]})`
                }
                className="-mr-2 font-normal text-muted-foreground"
              >
                {suggestionShown ? <Undo2Icon /> : <SparklesIcon />}
                {suggestionShown ? 'Desfazer' : 'Sugestão'}
              </Button>
            )}
          </legend>
          <StepListEditor steps={steps} onChange={setSteps} invalid={Boolean(errors.steps)} highlights={highlights} />
          <FieldError id="main-task-steps-error" message={errors.steps} />
        </fieldset>

        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">Cor do balão</legend>
          <div role="radiogroup" aria-label="Cor do balão" className="flex flex-wrap gap-1.5">
            {PALETTE.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={pickedColor === option}
                aria-label={`Cor ${option}`}
                title={option}
                onClick={() => setPickedColor(option)}
                className="size-7 rounded-full ring-offset-2 ring-offset-background outline-none focus-visible:ring-2 focus-visible:ring-ring aria-checked:ring-2 aria-checked:ring-foreground"
                style={{ backgroundColor: option }}
              />
            ))}
            <CustomColorButton color={pickedColor} onPick={setPickedColor} />
          </div>
          {pickedColor === undefined && (
            <p className="text-xs text-muted-foreground">Sem escolher, o sistema usa uma cor que nenhuma tarefa usa.</p>
          )}
        </fieldset>

        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">Esforço</legend>
          <div className="flex gap-2">
            {EFFORTS.map((option) => (
              <Button
                key={option}
                type="button"
                size="sm"
                variant={effort === option ? 'default' : 'outline'}
                aria-pressed={effort === option}
                onClick={() => changeEffort(option)}
                className={cn(
                  raisedEffort?.to === option &&
                    'bg-emerald-600 text-white hover:bg-emerald-600/90 dark:bg-emerald-500 dark:text-white dark:hover:bg-emerald-500/90',
                )}
                title={raisedEffort?.to === option ? 'Sugestão' : undefined}
              >
                {EFFORT_LABELS[option]}
              </Button>
            ))}
          </div>
          <FieldError id="main-task-effort-error" message={errors.effort} />
        </fieldset>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="main-task-deadline">Prazo em dias (opcional)</Label>
          <Input
            id="main-task-deadline"
            type="number"
            inputMode="numeric"
            min={MIN_DEADLINE_DAYS}
            max={MAX_DEADLINE_DAYS}
            step={1}
            className="w-28"
            value={deadlineDays}
            onChange={(event) => setDeadlineDays(event.target.value)}
            aria-invalid={Boolean(errors.deadlineDays)}
            aria-describedby="main-task-deadline-error"
          />
          <FieldError id="main-task-deadline-error" message={errors.deadlineDays} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button type="button" variant="outline" onClick={() => void saveAsTemplate()} disabled={savingTemplate}>
            <BookmarkPlusIcon />
            {savingTemplate ? 'Salvando modelo…' : 'Salvar como modelo'}
          </Button>
          <Button type="submit" disabled={submitting}>
            Salvar
          </Button>
        </div>
        {templateNote && (
          <p role="status" className={templateNote.error ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}>
            {templateNote.text}
          </p>
        )}
      </form>
    </div>
  )
}
