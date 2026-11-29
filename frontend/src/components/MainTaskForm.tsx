import { useEffect, useState, type FormEvent } from 'react'
import { BookmarkPlusIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PALETTE } from '@/models/colors'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import type { CreateMainTaskResult } from '@/controllers/tasksContext'
import { useTaskTemplates } from '@/controllers/useTaskTemplates'
import { cn } from '@/lib/utils'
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
  const { templates, save: saveTemplate, remove: removeTemplate } = useTaskTemplates()
  // Answer to "Salvar como modelo", shown for a moment under the buttons.
  const [templateNote, setTemplateNote] = useState<{ text: string; error: boolean } | null>(null)

  useEffect(() => {
    onDraftChange?.({ name, steps, color: pickedColor })
  }, [name, steps, pickedColor, onDraftChange])

  function applyTemplate(template: TaskTemplate) {
    setName(template.name)
    setDescription(template.description)
    setSteps(template.steps.map((text) => newStep(text)))
    setDeadlineDays(template.deadlineDays === undefined ? '' : String(template.deadlineDays))
    setEffort(template.effort)
    setErrors({})
    setTemplateNote(null)
  }

  function saveAsTemplate() {
    const template = templateFrom(
      { name, description, steps: steps.map((step) => step.text), effort, deadlineDays },
      crypto.randomUUID(),
      new Date().toISOString(),
    )
    if (!template) {
      setTemplateNote({ text: 'Para salvar um modelo, escreva o nome e pelo menos 1 passo.', error: true })
      return
    }
    const stored = saveTemplate(template)
    setTemplateNote(
      stored
        ? { text: `Modelo “${template.name}” salvo neste navegador.`, error: false }
        : { text: 'O navegador não deixou guardar o modelo (espaço cheio ou bloqueado).', error: true },
    )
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
        <TemplatePicker templates={templates} onUse={applyTemplate} onRemove={removeTemplate} />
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
          <legend className="mb-1.5 text-sm font-medium">Passos</legend>
          <StepListEditor steps={steps} onChange={setSteps} invalid={Boolean(errors.steps)} />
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
                onClick={() => setEffort(option)}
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
          <Button type="button" variant="outline" onClick={saveAsTemplate}>
            <BookmarkPlusIcon />
            Salvar como modelo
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
