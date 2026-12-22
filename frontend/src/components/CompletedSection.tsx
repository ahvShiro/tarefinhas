import { useMemo, useState } from 'react'
import { BookmarkPlusIcon, ChevronRightIcon, ImageIcon, PaperclipIcon, StickyNoteIcon, Trash2Icon, Undo2Icon } from 'lucide-react'
import { Link } from 'react-router'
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
import { useTasks } from '@/controllers/useTasks'
import { useTaskTemplates } from '@/controllers/useTaskTemplates'
import { useToast } from '@/controllers/useToast'
import { completedByWeek, completedDayKeys, doneTime, weekKeyOf } from '@/models/completed'
import type { MainTask } from '@/models/mainTask'
import type { MiniTask } from '@/models/miniTask'
import { photoUrl } from '@/models/repositories/attachmentStore'
import { formatDay } from '@/models/stepAttachment'
import { templateFromMainTask } from '@/models/taskTemplate'
import { ROUTES } from '@/views/routes'
import { CompletedStepDialog, CompletedTaskDialog } from './CompletedDialogs'
import { CompletedWeekPicker } from './CompletedWeekPicker'
import { MonthCalendar } from './MonthCalendar'

/**
 * "Concluídas" in the profile: one week at a time (‹ › or the calendar), the done steps by task. A click on a task
 * shows all its steps and "Salvar como modelo"; a click on a step shows its photos and note. "Desfazer conclusão"
 * brings a step back (to the bank, or to its day in "Em foco"); "Excluir" deletes it, but its photos stay in the
 * gallery.
 */
export function CompletedSection() {
  const { loading, loadFailed, miniTasks, getMainTask, toggleDone, deleteMiniTask } = useTasks()
  const { settleDeletedSteps } = useAttachments()
  const [weekKey, setWeekKey] = useState(() => weekKeyOf(new Date()))
  const weeks = useMemo(() => completedByWeek(miniTasks, getMainTask), [miniTasks, getMainTask])
  const doneDays = useMemo(() => completedDayKeys(miniTasks), [miniTasks])
  const week = weeks.find((candidate) => candidate.start === weekKey)
  const total = weeks.reduce((sum, item) => sum + item.count, 0)
  const [taskId, setTaskId] = useState<string | null>(null)
  const [stepId, setStepId] = useState<string | null>(null)
  const [toDelete, setToDelete] = useState<{ miniTask: MiniTask; mainTask: MainTask } | null>(null)
  const { toast } = useToast()
  const { save: saveTemplate } = useTaskTemplates()

  function saveAsTemplate(mainTask: MainTask) {
    const steps = miniTasks.filter((miniTask) => miniTask.mainTaskId === mainTask.id)
    const stored = saveTemplate(templateFromMainTask(mainTask, steps, crypto.randomUUID(), new Date().toISOString()))
    if (stored) toast(`Modelo “${mainTask.name}” salvo. Use em “Nova tarefa”.`)
    else toast('O navegador não deixou guardar o modelo.', 'error')
  }

  const openStep = miniTasks.find((miniTask) => miniTask.id === stepId)
  const openTask = taskId === null ? undefined : getMainTask(taskId)

  async function confirmDelete() {
    if (!toDelete) return
    const target = toDelete
    setToDelete(null)
    // The API keeps the attachments of a done step (they stay in the gallery); then the list on screen follows.
    try {
      await deleteMiniTask(target.miniTask.id)
    } catch (error) {
      toast(error instanceof Error && error.message ? error.message : 'Não foi possível excluir. Tente de novo.', 'error')
      return
    }
    settleDeletedSteps([target])
    toast(`“${target.miniTask.text}” foi excluído. Os anexos dele continuam na galeria.`)
  }

  return (
    <section className="flex w-full flex-col gap-3 lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start lg:gap-6">
      {/* Wide screens: the month stays open beside the list (key: a new month when the week moves to another). */}
      <div className="hidden rounded-lg border bg-card p-3 lg:block">
        <MonthCalendar
          key={weekKey.slice(0, 7)}
          mode="week"
          selected={weekKey}
          onSelect={setWeekKey}
          markedDays={doneDays}
          markedLabel="com tarefas concluídas"
        />
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <div className="lg:hidden">
          <CompletedWeekPicker weekKey={weekKey} onChange={setWeekKey} doneDays={doneDays} />
        </div>
        <div className="hidden lg:block">
          <CompletedWeekPicker weekKey={weekKey} onChange={setWeekKey} doneDays={doneDays} calendarBeside />
        </div>
        {loading ? (
          <p className="text-sm text-muted-foreground">Carregando…</p>
        ) : loadFailed ? (
          <p className="text-sm text-muted-foreground">Não foi possível carregar as tarefas.</p>
        ) : !week ? (
          <p className="py-2 text-center text-sm text-muted-foreground">
            {total === 0 ? 'Nenhuma tarefinha concluída ainda.' : 'Nenhuma tarefinha concluída nesta semana.'}
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-xs text-muted-foreground">
              {week.count === 1 ? '1 passo concluído' : `${week.count} passos concluídos`}
            </p>
            <div className="grid gap-3 xl:grid-cols-2">
              {week.groups.map((group) => (
                <div key={group.mainTask.id} className="flex flex-col gap-1 rounded-lg border bg-card p-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setTaskId(group.mainTask.id)}
                      className="flex min-w-0 flex-1 items-center gap-1.5 rounded px-1 text-left text-xs font-semibold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                      title="Ver a tarefa e todos os passos"
                    >
                      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: group.mainTask.color }} />
                      <span className="min-w-0 flex-1 truncate">{group.mainTask.name}</span>
                      <ChevronRightIcon className="size-3.5 text-muted-foreground" />
                    </button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => saveAsTemplate(group.mainTask)}
                      aria-label={`Salvar “${group.mainTask.name}” como modelo`}
                      title="Salvar como modelo"
                    >
                      <BookmarkPlusIcon />
                    </Button>
                  </div>
                  <ul className="flex flex-col gap-0.5">
                    {group.steps.map((step) => (
                      <CompletedStep
                        key={step.id}
                        miniTask={step}
                        onOpen={() => setStepId(step.id)}
                        onUndo={() => void toggleDone(step.id)}
                        onDelete={() => setToDelete({ miniTask: step, mainTask: group.mainTask })}
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        )}
        <Link to={ROUTES.gallery} className="self-start text-xs text-muted-foreground underline-offset-2 hover:underline">
          Ver as fotos na galeria
        </Link>
      </div>

      <CompletedTaskDialog
        mainTask={openTask}
        steps={miniTasks.filter((miniTask) => miniTask.mainTaskId === taskId)}
        onOpenStep={(id) => {
          setTaskId(null)
          setStepId(id)
        }}
        onClose={() => setTaskId(null)}
      />
      <CompletedStepDialog
        miniTask={openStep}
        mainTask={openStep ? getMainTask(openStep.mainTaskId) : undefined}
        onUndoDone={(id) => void toggleDone(id)}
        onDelete={(miniTask, mainTask) => setToDelete({ miniTask, mainTask })}
        onOpenTask={(id) => {
          setStepId(null)
          setTaskId(id)
        }}
        onClose={() => setStepId(null)}
      />
      <Dialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        {toDelete && (
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>Excluir passo concluído?</DialogTitle>
              <DialogDescription>
                “{toDelete.miniTask.text}”, de {toDelete.mainTask.name}, será apagado e não dá para desfazer. As fotos dele
                continuam na galeria.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setToDelete(null)}>
                Cancelar
              </Button>
              <Button variant="destructive" onClick={() => void confirmDelete()}>
                Excluir
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </section>
  )
}

function CompletedStep({
  miniTask,
  onOpen,
  onUndo,
  onDelete,
}: {
  miniTask: MiniTask
  onOpen: () => void
  onUndo: () => void
  onDelete: () => void
}) {
  const { photosOf, textsOf, filesOf } = useAttachments()
  const photos = photosOf(miniTask.id)
  const texts = textsOf(miniTask.id).length
  const files = filesOf(miniTask.id).length

  return (
    <li className="flex items-center gap-1 rounded-md hover:bg-muted/50">
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        title="Ver fotos, textos e arquivos"
      >
        <span className="min-w-0 flex-1">
          <span className="block break-words">{miniTask.text}</span>
          <span className="flex items-center gap-2 text-xs text-muted-foreground [&_svg]:size-3">
            {formatDay(doneTime(miniTask))}
            {photos.length > 0 && (
              <span className="inline-flex items-center gap-0.5">
                <ImageIcon />
                {photos.length}
              </span>
            )}
            {texts > 0 && (
              <span className="inline-flex items-center gap-0.5" title="Textos">
                <StickyNoteIcon />
                {texts}
              </span>
            )}
            {files > 0 && (
              <span className="inline-flex items-center gap-0.5" title="Arquivos">
                <PaperclipIcon />
                {files}
              </span>
            )}
          </span>
        </span>
        {photos[0] && (
          <img src={photoUrl(photos[0].id, 'thumb')} alt="" loading="lazy" className="size-9 shrink-0 rounded object-cover ring-1 ring-border" />
        )}
      </button>
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={onUndo}
        aria-label={`Desfazer a conclusão de “${miniTask.text}”`}
        title="Desfazer conclusão (volta para o banco ou para o dia dele)"
      >
        <Undo2Icon />
      </Button>
      <Button variant="ghost" size="icon-sm" onClick={onDelete} aria-label={`Excluir “${miniTask.text}”`} title="Excluir">
        <Trash2Icon />
      </Button>
    </li>
  )
}
