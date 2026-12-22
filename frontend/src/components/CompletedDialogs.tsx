import { useState } from 'react'
import { BookmarkPlusIcon, CheckCircle2Icon, CircleIcon, ImageIcon, Trash2Icon, Undo2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useAttachments } from '@/controllers/useAttachments'
import { useTaskTemplates } from '@/controllers/useTaskTemplates'
import { doneTime } from '@/models/completed'
import { EFFORT_LABELS, getDeadline, type MainTask } from '@/models/mainTask'
import type { MiniTask } from '@/models/miniTask'
import { formatDay } from '@/models/stepAttachment'
import { templateFromMainTask } from '@/models/taskTemplate'
import { AttachButton, StepAttachmentList } from './StepAttachments'
import { useStepAttachments } from './useStepAttachments'

interface CompletedTaskDialogProps {
  /** The MainTask to show. Undefined closes the dialog. */
  mainTask?: MainTask
  /** All its steps, done or not. */
  steps: MiniTask[]
  onOpenStep: (miniTaskId: string) => void
  onClose: () => void
}

/** A MainTask from "Concluídas": its fields, every step (done or not) and "Salvar como modelo". */
export function CompletedTaskDialog({ mainTask, steps, onOpenStep, onClose }: CompletedTaskDialogProps) {
  return (
    <Dialog open={mainTask !== undefined} onOpenChange={(open) => !open && onClose()}>
      {mainTask && <TaskBody mainTask={mainTask} steps={steps} onOpenStep={onOpenStep} />}
    </Dialog>
  )
}

function TaskBody({ mainTask, steps, onOpenStep }: { mainTask: MainTask; steps: MiniTask[]; onOpenStep: (id: string) => void }) {
  const { save } = useTaskTemplates()
  const { photosOf } = useAttachments()
  const [saved, setSaved] = useState<{ text: string; error: boolean } | null>(null)
  const [saving, setSaving] = useState(false)
  const ordered = [...steps].sort((a, b) => a.position - b.position)
  const doneCount = ordered.filter((step) => step.done).length
  const deadline = getDeadline(mainTask)

  async function saveTemplate() {
    setSaving(true)
    setSaved(null)
    try {
      const result = await save(templateFromMainTask(mainTask, steps))
      setSaved(
        result.ok ? { text: 'Modelo salvo. Use em “Nova tarefa”.', error: false } : { text: result.message, error: true },
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
      <DialogHeader>
        <div className="h-1.5 w-12 rounded-full" style={{ backgroundColor: mainTask.color }} />
        <DialogTitle>{mainTask.name}</DialogTitle>
        <DialogDescription className="whitespace-pre-wrap">{mainTask.description}</DialogDescription>
        <p className="text-xs text-muted-foreground">
          Esforço: {EFFORT_LABELS[mainTask.effort]}
          {deadline && ` · Prazo: ${formatDay(deadline.toISOString())}`} · {doneCount} de {ordered.length}{' '}
          {ordered.length === 1 ? 'passo feito' : 'passos feitos'}
        </p>
      </DialogHeader>

      <ul className="flex flex-col gap-1">
        {ordered.map((step) => {
          const photoCount = photosOf(step.id).length
          return (
            <li key={step.id}>
              <button
                type="button"
                onClick={() => onOpenStep(step.id)}
                className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0"
              >
                {step.done ? (
                  <CheckCircle2Icon style={{ color: mainTask.color }} aria-label="Feito" />
                ) : (
                  <CircleIcon className="text-muted-foreground" aria-label="Não feito" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block break-words">{step.text}</span>
                  <span className="flex items-center gap-2 text-xs text-muted-foreground [&_svg]:mt-0 [&_svg]:size-3">
                    {step.done
                      ? `Feito em ${formatDay(doneTime(step))}`
                      : step.scheduledDate
                        ? `Planejado para ${step.scheduledDate.split('-').reverse().join('/')}`
                        : 'No banco'}
                    {photoCount > 0 && (
                      <span className="inline-flex items-center gap-0.5">
                        <ImageIcon />
                        {photoCount}
                      </span>
                    )}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <DialogFooter className="items-center sm:justify-between">
        {saved ? (
          <span role="status" className={saved.error ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}>
            {saved.text}
          </span>
        ) : (
          <span />
        )}
        <Button variant="outline" onClick={() => void saveTemplate()} disabled={saving}>
          <BookmarkPlusIcon />
          {saving ? 'Salvando modelo…' : 'Salvar como modelo'}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

interface CompletedStepDialogProps {
  miniTask?: MiniTask
  mainTask?: MainTask
  onUndoDone: (miniTaskId: string) => void
  onDelete: (miniTask: MiniTask, mainTask: MainTask) => void
  onOpenTask: (mainTaskId: string) => void
  onClose: () => void
}

/** A step from "Concluídas": its photos (open large, send more), its note, and undo or delete. */
export function CompletedStepDialog({ miniTask, mainTask, onClose, ...actions }: CompletedStepDialogProps) {
  return (
    <Dialog open={Boolean(miniTask && mainTask)} onOpenChange={(open) => !open && onClose()}>
      {miniTask && mainTask && <StepBody miniTask={miniTask} mainTask={mainTask} onClose={onClose} {...actions} />}
    </Dialog>
  )
}

function StepBody({
  miniTask,
  mainTask,
  onUndoDone,
  onDelete,
  onOpenTask,
  onClose,
}: Omit<CompletedStepDialogProps, 'miniTask' | 'mainTask'> & { miniTask: MiniTask; mainTask: MainTask }) {
  const attachments = useStepAttachments(miniTask)
  return (
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
      <div className="absolute top-2 right-10">
        <AttachButton state={attachments} />
      </div>
      <DialogHeader className="pr-28">
        <button
          type="button"
          onClick={() => onOpenTask(mainTask.id)}
          className="flex items-center gap-1.5 self-start rounded text-xs font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          title="Ver a tarefa"
        >
          <span className="size-2 rounded-full" style={{ backgroundColor: mainTask.color }} />
          {mainTask.name}
        </button>
        <DialogTitle>{miniTask.text}</DialogTitle>
        <DialogDescription>
          {miniTask.done ? `Concluído em ${formatDay(doneTime(miniTask))}.` : 'Ainda não concluído.'}
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-1.5">
        <h3 className="text-xs font-medium text-muted-foreground">Fotos, textos e arquivos</h3>
        <StepAttachmentList state={attachments} />
      </div>

      {miniTask.done && (
        <DialogFooter className="sm:justify-between">
          <Button
            variant="ghost"
            className="text-destructive hover:text-destructive"
            onClick={() => {
              onDelete(miniTask, mainTask)
              onClose()
            }}
          >
            <Trash2Icon />
            Excluir
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              onUndoDone(miniTask.id)
              onClose()
            }}
          >
            <Undo2Icon />
            Desfazer conclusão
          </Button>
        </DialogFooter>
      )}
    </DialogContent>
  )
}
