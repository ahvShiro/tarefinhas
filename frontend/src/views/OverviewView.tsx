import { useCallback, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { PanelLeftCloseIcon, PanelLeftOpenIcon, PlusIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Button, buttonVariants } from '@/components/ui/button'
import { EditMainTaskDialog } from '@/components/EditMainTaskDialog'
import { FocusArea } from '@/components/FocusArea'
import { PhotoPromptDialog } from '@/components/PhotoPromptDialog'
import type { MainTaskFormDraft } from '@/components/MainTaskForm'
import { MainTaskFormDialog } from '@/components/MainTaskFormDialog'
import { MainTaskSidePanel } from '@/components/MainTaskSidePanel'
import { useMediaQuery } from '@/components/useMediaQuery'
import { AppBottomNav } from '@/components/AppBottomNav'
import { AppBrand } from '@/components/AppBrand'
import { ProfileButton } from '@/components/ProfileButton'
import { ResizeHandle } from '@/components/ResizeHandle'
import { MiniTaskCard } from '@/components/MiniTaskCard'
import { forgetMotion, queueLand, queuePour } from '@/components/glass/bubbleMotion'
import { pointerDropTarget, scrollsUnderPointer, trackDragPointer } from '@/views/pointerDrop'
import { AddStepDialog, DeleteMainTaskDialog, DeleteMiniTaskDialog } from '@/components/MiniTaskActionDialogs'
import { SetTimeDialog } from '@/components/SetTimeDialog'
import { MiniTaskDetailDialog } from '@/components/MiniTaskDetailDialog'
import { OverdueDialog } from '@/components/OverdueDialog'
import { TaskBank } from '@/components/TaskBank'
import { UndoToast } from '@/components/UndoToast'
import { useUndoableDelete, type PendingDelete } from '@/components/useUndoableDelete'
import { useUndoableDone } from '@/components/useUndoableDone'
import { MainTaskMenuContext, type MainTaskMenuActions } from '@/controllers/mainTaskMenuContext'
import { MiniTaskMenuContext, type MiniTaskMenuActions } from '@/controllers/miniTaskMenuContext'
import { usePhotoPrompt } from '@/controllers/usePhotoPrompt'
import { usePreferences } from '@/controllers/usePreferences'
import { useToast } from '@/controllers/useToast'
import { useAttachments } from '@/controllers/useAttachments'
import { useTaskTemplates } from '@/controllers/useTaskTemplates'
import { useTasks } from '@/controllers/useTasks'
import { cn } from '@/lib/utils'
import { pickFreeColor } from '@/models/colors'
import type { DraftTask } from '@/models/draftTask'
import { upcomingDays } from '@/models/focus'
import type { MainTaskInput } from '@/models/mainTaskInput'
import { hourSlotOf, isInTaskBank, type MiniTask } from '@/models/miniTask'
import { templateFromMainTask } from '@/models/taskTemplate'
import { parseDropId, TASK_BANK_DROP_ID } from './dropTargets'
import { PROGRESS_LINK, ROUTES } from './routes'

// Limits of the width of "Em foco" when the person drags its edge: 18rem, and the bank keeps at least 360 px.
const FOCUS_MIN_WIDTH_PX = 288
const BANK_MIN_WIDTH_PX = 360
const RESIZE_HANDLE_WIDTH_PX = 12 // `w-3` in `ResizeHandle`

// A click right after a drop must not open the detail dialog.
const CLICK_AFTER_DRAG_GUARD_MS = 150

export function OverviewView() {
  const {
    loading,
    loadFailed,
    mainTasks,
    miniTasks,
    getMainTask,
    createMainTask,
    toggleDone,
    scheduleMiniTask,
    unscheduleMiniTask,
    copyMiniTask,
    addStep,
    deleteMiniTask,
    editMainTask,
    duplicateMainTask,
    deleteMainTask,
    sendMainTaskToToday,
    setMiniTaskTime,
    overdueMiniTasks,
    postponeMiniTask,
    forgetMiniTask,
  } = useTasks()
  const { photosOf, settleDeletedSteps } = useAttachments()
  const photoCountOf = useCallback((miniTaskId: string) => photosOf(miniTaskId).length, [photosOf])
  const [formOpen, setFormOpen] = useState(false)
  // Wide screens: "Nova tarefa" opens a panel beside the bank, and the draft of the task shows in the bank while
  // the person writes. Narrow screens keep the dialog (no room for both).
  const wide = useMediaQuery('(min-width: 1024px)')
  const [draft, setDraft] = useState<DraftTask | null>(null)
  const [landing, setLanding] = useState<{ name: string; color: string } | null>(null)
  const draftColor = draft?.color
  const updateDraft = useCallback(
    (form: MainTaskFormDraft) =>
      setDraft((current) =>
        current ? { color: form.color ?? current.color, name: form.name, steps: form.steps } : current,
      ),
    [],
  )
  const [detailMiniTaskId, setDetailMiniTaskId] = useState<string | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  // The days and the start hour of "Em foco" come from the preferences (profile); the field changes the days
  // only for this visit.
  const { preferences } = usePreferences()
  const [focusDays, setFocusDays] = useState(() => preferences.focusDays)
  const [focusOpen, setFocusOpen] = useState(true)
  // "Em foco" fills the screen and the task bank hides. Not saved on reload.
  const [focusExpanded, setFocusExpanded] = useState(false)
  // Width in px after the person drags the edge. Null keeps the default (a quarter of the screen).
  const [focusWidth, setFocusWidth] = useState<number | null>(null)
  const mainRef = useRef<HTMLElement>(null)
  const focusRef = useRef<HTMLDivElement>(null)
  // Id of the MainTask that gets a new step.
  const [addStepFor, setAddStepFor] = useState<string | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleteMainTaskId, setDeleteMainTaskId] = useState<string | null>(null)
  const [editMainTaskId, setEditMainTaskId] = useState<string | null>(null)
  const { save: saveTemplate } = useTaskTemplates()
  const { toast } = useToast()
  /** Runs an action; on success shows `success` (if any), on failure the reason, so nothing fails in silence. */
  const attempt = useCallback(
    async (work: () => Promise<unknown>, success?: string) => {
      try {
        await work()
        if (success) toast(success)
      } catch (error) {
        toast(error instanceof Error && error.message ? error.message : 'Não foi possível concluir. Tente de novo.', 'error')
      }
    },
    [toast],
  )
  // A confirmed deletion waits a few seconds ("Desfazer") before going to the API.
  // Before the API deletes, the photos are settled: done steps keep theirs in the gallery, the others lose them.
  // If the photos cannot be kept, the deletion stops, so the proof of a done step is never lost.
  const commitDelete = useCallback(
    async (pending: PendingDelete) => {
      const steps = miniTasks
        .filter((miniTask) =>
          pending.kind === 'mainTask' ? miniTask.mainTaskId === pending.id : miniTask.id === pending.id,
        )
        .flatMap((miniTask) => {
          const mainTask = getMainTask(miniTask.mainTaskId)
          return mainTask ? [{ miniTask, mainTask }] : []
        })
      const settled = await settleDeletedSteps(steps)
      if (!settled.ok) {
        toast(`A exclusão foi cancelada: não deu para guardar as fotos (${settled.message})`, 'error')
        return
      }
      await (pending.kind === 'mainTask' ? deleteMainTask(pending.id) : deleteMiniTask(pending.id))
    },
    [miniTasks, getMainTask, settleDeletedSteps, deleteMainTask, deleteMiniTask, toast],
  )
  const { pending: pendingDelete, request: requestDelete, undo: undoDelete } = useUndoableDelete(commitDelete)
  // What the screen shows: the waiting deletion is already hidden.
  const visibleMiniTasks = useMemo(() => {
    if (!pendingDelete) return miniTasks
    return miniTasks.filter((miniTask) =>
      pendingDelete.kind === 'mainTask' ? miniTask.mainTaskId !== pendingDelete.id : miniTask.id !== pendingDelete.id,
    )
  }, [miniTasks, pendingDelete])
  const [timeFor, setTimeFor] = useState<string | null>(null)
  const [overBank, setOverBank] = useState(false)
  // The copy under the pointer while dragging, and the bubble that stays where it was dropped until the step
  // moves (the API answers). Then the real card pours into its slot from there (`bubbleMotion`).
  const overlayRef = useRef<HTMLDivElement>(null)
  const [dropGhost, setDropGhost] = useState<{ miniTask: MiniTask; color: string; rect: DOMRect } | null>(null)
  const lastDragEndAt = useRef(0)

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  const openDetail = useCallback((miniTaskId: string) => {
    if (Date.now() - lastDragEndAt.current < CLICK_AFTER_DRAG_GUARD_MS) return
    setDetailMiniTaskId(miniTaskId)
  }, [])

  const menuActions = useMemo<MiniTaskMenuActions>(
    () => ({
      days: upcomingDays(focusDays),
      onCopy: (miniTaskId, date) =>
        void attempt(
          () => copyMiniTask(miniTaskId, date),
          date === undefined
            ? 'Passo copiado para o banco.'
            : `Passo copiado para ${upcomingDays(focusDays).find((day) => day.date === date)?.label ?? 'o dia escolhido'}.`,
        ),
      onAddStep: (miniTaskId) =>
        setAddStepFor(miniTasks.find((miniTask) => miniTask.id === miniTaskId)?.mainTaskId ?? null),
      onDelete: setDeleteId,
      onSetTime: setTimeFor,
    }),
    [copyMiniTask, focusDays, miniTasks, attempt],
  )

  const mainTaskMenuActions = useMemo<MainTaskMenuActions>(
    () => ({
      onEdit: setEditMainTaskId,
      onAddStep: setAddStepFor,
      onDuplicate: (mainTaskId) => void attempt(() => duplicateMainTask(mainTaskId), 'Tarefa duplicada. A cópia está no banco.'),
      onSaveTemplate: (mainTaskId) => {
        const mainTask = getMainTask(mainTaskId)
        if (!mainTask) return
        const stored = saveTemplate(templateFromMainTask(mainTask, miniTasks, crypto.randomUUID(), new Date().toISOString()))
        if (stored) toast(`Modelo “${mainTask.name}” salvo. Use em “Nova tarefa”.`)
        else toast('O navegador não deixou guardar o modelo.', 'error')
      },
      onSendToToday: (mainTaskId) => {
        const count = miniTasks.filter(
          (miniTask) => miniTask.mainTaskId === mainTaskId && isInTaskBank(miniTask) && !miniTask.done,
        ).length
        void attempt(
          () => sendMainTaskToToday(mainTaskId),
          count === 1 ? '1 passo foi para hoje.' : `${count} passos foram para hoje.`,
        )
      },
      onDelete: setDeleteMainTaskId,
    }),
    [duplicateMainTask, sendMainTaskToToday, getMainTask, miniTasks, saveTemplate, attempt, toast],
  )

  // Checking a step without photo as done suggests sending one (never required).
  const photoPrompt = usePhotoPrompt()
  const { beforeToggle } = photoPrompt
  // A done step leaves the bank and "Em foco" at once; "Desfazer" checks it back for a few seconds.
  const uncheck = useCallback((miniTaskId: string) => void toggleDone(miniTaskId), [toggleDone])
  const { justDone, announce: announceDone, undo: undoDone } = useUndoableDone(uncheck)
  const handleToggleDone = useCallback(
    (miniTaskId: string) => {
      const miniTask = miniTasks.find((candidate) => candidate.id === miniTaskId)
      beforeToggle(miniTask)
      void toggleDone(miniTaskId)
      if (miniTask && !miniTask.done) announceDone({ id: miniTask.id, text: miniTask.text })
    },
    [toggleDone, beforeToggle, miniTasks, announceDone],
  )
  // Bank and "Em foco" show only steps not done; done ones live in "Concluídas" (profile) and the gallery.
  const openMiniTasks = useMemo(
    () => visibleMiniTasks.filter((miniTask) => !miniTask.done && miniTask.id !== dropGhost?.miniTask.id),
    [visibleMiniTasks, dropGhost],
  )

  function handleDragStart(event: DragStartEvent) {
    const miniTaskId = String(event.active.id)
    setDraggingId(miniTaskId)
    // Only the area under the pointer scrolls by itself while dragging (`scrollsUnderPointer`).
    trackDragPointer(event.activatorEvent)
    const miniTask = miniTasks.find((candidate) => candidate.id === miniTaskId)
    setOverBank(miniTask !== undefined && isInTaskBank(miniTask))
  }

  function handleDragOver(event: DragOverEvent) {
    setOverBank(event.over?.id === TASK_BANK_DROP_ID)
  }

  function handleDragEnd(event: DragEndEvent) {
    setDraggingId(null)
    lastDragEndAt.current = Date.now()
    if (!event.over) return

    const miniTaskId = String(event.active.id)
    const target = parseDropId(String(event.over.id))
    const miniTask = miniTasks.find((candidate) => candidate.id === miniTaskId)
    // Only miniTasks are scheduled: a MainTask node only moves inside the bank.
    if (!target || !miniTask) return
    // Dropped back in the bank: it only moved inside the graph.
    if (target.kind === 'bank' && isInTaskBank(miniTask)) return
    const from = overlayRef.current?.firstElementChild?.getBoundingClientRect()
    const color = getMainTask(miniTask.mainTaskId)?.color
    const hold = (action: Promise<unknown>, kind: 'pour' | 'land') => {
      if (from && color) {
        if (kind === 'pour') queuePour(miniTaskId, from)
        else queueLand(miniTaskId)
        setDropGhost({ miniTask, color, rect: from })
      }
      void action
        .catch(() => forgetMotion(miniTaskId))
        .finally(() => setDropGhost((ghost) => (ghost?.miniTask.id === miniTaskId ? null : ghost)))
    }
    if (target.kind === 'bank') hold(unscheduleMiniTask(miniTaskId), 'land')
    if (target.kind === 'day') hold(scheduleMiniTask(miniTaskId, target.date), 'pour')
    if (target.kind === 'slot') {
      // Dropped in the slot where it already is: keep its exact time (13:23 stays 13:23).
      const sameSlot =
        miniTask.scheduledDate === target.date &&
        miniTask.scheduledTime !== undefined &&
        hourSlotOf(miniTask.scheduledTime) === target.time
      // In another slot, it takes the hour of that slot (13:23 dropped in 14:00 becomes 14:00).
      if (!sameSlot) hold(scheduleMiniTask(miniTaskId, target.date, target.time), 'pour')
    }
  }

  const dragging = miniTasks.find((miniTask) => miniTask.id === draggingId)
  const draggingColor = dragging ? getMainTask(dragging.mainTaskId)?.color : undefined
  // A bank card held over the bank moves itself in the graph, so the copy under the pointer is not needed.
  const showOverlay = dragging !== undefined && !(isInTaskBank(dragging) && overBank)
  const detailMiniTask = visibleMiniTasks.find((miniTask) => miniTask.id === detailMiniTaskId)
  const detailMainTask = detailMiniTask ? getMainTask(detailMiniTask.mainTaskId) : undefined
  const addStepMainTask = addStepFor === null ? undefined : getMainTask(addStepFor)
  const deleteMainTaskTarget = deleteMainTaskId === null ? undefined : getMainTask(deleteMainTaskId)
  const timeMiniTask = miniTasks.find((miniTask) => miniTask.id === timeFor)
  const deleteMiniTaskTarget = miniTasks.find((miniTask) => miniTask.id === deleteId)
  const deleteIsLastStep =
    deleteMiniTaskTarget !== undefined &&
    miniTasks.filter((miniTask) => miniTask.mainTaskId === deleteMiniTaskTarget.mainTaskId).length === 1

  return (
    <MiniTaskMenuContext.Provider value={menuActions}>
      <MainTaskMenuContext.Provider value={mainTaskMenuActions}>
      <div className="flex h-dvh flex-col gap-3 p-3 pb-20 md:pb-3">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1>
              <AppBrand />
            </h1>
            <Button
              variant="outline"
              size="sm"
              aria-expanded={focusOpen}
              aria-controls="focus-panel"
              title={focusOpen ? 'Fechar o Em foco' : 'Abrir o Em foco'}
              onClick={() => {
                setFocusOpen((open) => !open)
                setFocusExpanded(false)
              }}
            >
              {focusOpen ? <PanelLeftCloseIcon /> : <PanelLeftOpenIcon />}
              Em foco
            </Button>
          </div>
          <div className="flex items-center gap-2">
            {/* On phones the bottom menu has these. */}
            <div className="hidden items-center gap-2 md:flex">
              <Link to={ROUTES.pick} className={buttonVariants({ variant: 'outline' })}>
                Escolher tarefas do dia
              </Link>
              <Link to={ROUTES.gallery} className={buttonVariants({ variant: 'outline' })}>
                Galeria
              </Link>
              <Link to={PROGRESS_LINK} className={buttonVariants({ variant: 'outline' })}>
                Progresso
              </Link>
            </div>
            <Button
              onClick={() => {
                if (!wide) {
                  setFormOpen(true)
                  return
                }
                if (draft) return
                // The bank must be in view for the draft; the color is free now and the task will keep it.
                setFocusExpanded(false)
                setDraft({ color: pickFreeColor(mainTasks.map((task) => task.color)), name: '', steps: [] })
              }}
              aria-expanded={wide ? draft !== null : undefined}
            >
              <PlusIcon />
              Nova tarefa
            </Button>
            <div className="hidden md:block">
              <ProfileButton />
            </div>
          </div>
        </header>

        {loading ? (
          <p className="text-sm text-muted-foreground">
            {loadFailed
              ? 'Não foi possível carregar as tarefas. Recarregue a página para tentar de novo.'
              : 'Carregando…'}
          </p>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={pointerDropTarget}
            // Up and down only, near the top or bottom of the list under the pointer, and not too fast.
            autoScroll={{ threshold: { x: 0, y: 0.12 }, acceleration: 5, canScroll: scrollsUnderPointer }}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
            onDragCancel={() => setDraggingId(null)}
          >
            <main ref={mainRef} className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:flex lg:gap-0">
              {focusOpen && (
                <>
                  <div
                    id="focus-panel"
                    ref={focusRef}
                    style={focusWidth === null ? undefined : ({ '--focus-width': `${focusWidth}px` } as CSSProperties)}
                    className={cn(
                      'flex min-h-0 flex-col',
                      focusExpanded
                        ? 'lg:flex-1'
                        : cn('lg:flex-none', focusWidth === null ? 'lg:w-1/4 lg:min-w-72' : 'lg:w-(--focus-width)'),
                    )}
                  >
                    <FocusArea
                      miniTasks={openMiniTasks}
                      getMainTask={getMainTask}
                      onOpen={openDetail}
                      onToggleDone={handleToggleDone}
                      initialDayCount={focusDays}
                      dayStartHour={preferences.dayStartHour}
                      onDayCountChange={setFocusDays}
                      photoCountOf={photoCountOf}
                      expanded={focusExpanded}
                      onToggleExpanded={() => setFocusExpanded((expanded) => !expanded)}
                    />
                  </div>
                  {!focusExpanded && (
                  <ResizeHandle
                    className="hidden lg:flex"
                    label="Largura do Em foco"
                    value={focusWidth ?? undefined}
                    getWidth={() => focusRef.current?.offsetWidth ?? FOCUS_MIN_WIDTH_PX}
                    getMin={() => FOCUS_MIN_WIDTH_PX}
                    getMax={() => (mainRef.current?.clientWidth ?? 0) - BANK_MIN_WIDTH_PX - RESIZE_HANDLE_WIDTH_PX}
                    onResize={setFocusWidth}
                  />
                  )}
                </>
              )}
              <div className={cn('flex min-h-0 min-w-0 flex-col lg:flex-1', focusOpen && focusExpanded && 'hidden')}>
                <TaskBank
                  mainTasks={mainTasks}
                  miniTasks={openMiniTasks}
                  onOpen={openDetail}
                  onToggleDone={handleToggleDone}
                  draft={wide ? draft : null}
                  landing={landing}
                  sidePanel={
                    wide && draftColor ? (
                      <MainTaskSidePanel
                        color={draftColor}
                        onDraftChange={updateDraft}
                        onClose={() => setDraft(null)}
                        onSubmit={async (input: MainTaskInput) => {
                          const result = await createMainTask(input)
                          if (result.ok) {
                            // The real task is born where the draft was (TaskBank), then the panel closes.
                            setLanding({ name: input.name.trim(), color: draftColor })
                            window.setTimeout(() => setLanding(null), 2000)
                            toast('Tarefa criada. Os passos estão no banco.')
                          }
                          return result
                        }}
                      />
                    ) : null
                  }
                />
              </div>
            </main>
            <DragOverlay dropAnimation={null}>
              {showOverlay && dragging && draggingColor && (
                // The overlay has the size of the card that was picked up: the balloon sits in its middle.
                <div ref={overlayRef} className="grid size-full place-items-center">
                  <MiniTaskCard miniTask={dragging} color={draggingColor} compact follow />
                </div>
              )}
            </DragOverlay>
            {dropGhost && (
              <div
                aria-hidden
                className="pointer-events-none fixed z-50"
                style={{ left: dropGhost.rect.left, top: dropGhost.rect.top, width: dropGhost.rect.width }}
              >
                <MiniTaskCard miniTask={dropGhost.miniTask} color={dropGhost.color} compact docked={false} />
              </div>
            )}
          </DndContext>
        )}

        <OverdueDialog
          miniTask={overdueMiniTasks[0]}
          mainTask={overdueMiniTasks[0] ? getMainTask(overdueMiniTasks[0].mainTaskId) : undefined}
          remaining={overdueMiniTasks.length}
          onPostpone={(id) => void postponeMiniTask(id)}
          onForget={(id) => void forgetMiniTask(id)}
        />
        <MainTaskFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          onSubmit={async (input) => {
            const result = await createMainTask(input)
            if (result.ok) toast('Tarefa criada. Os passos estão no banco.')
            return result
          }}
        />
        <MiniTaskDetailDialog
          miniTask={detailMiniTask}
          mainTask={detailMainTask}
          siblings={visibleMiniTasks.filter((miniTask) => miniTask.mainTaskId === detailMiniTask?.mainTaskId)}
          onToggleDone={handleToggleDone}
          onSetTime={(miniTaskId) => {
            setDetailMiniTaskId(null)
            setTimeFor(miniTaskId)
          }}
          onClose={() => setDetailMiniTaskId(null)}
        />
        <SetTimeDialog
          miniTask={timeMiniTask}
          mainTask={timeMiniTask ? getMainTask(timeMiniTask.mainTaskId) : undefined}
          onSubmit={(miniTaskId, time) =>
            void attempt(() => setMiniTaskTime(miniTaskId, time), time ? `Hora definida: ${time}.` : 'Hora tirada.')
          }
          onClose={() => setTimeFor(null)}
        />
        <AddStepDialog
          mainTask={addStepMainTask}
          onSubmit={async (mainTaskId, text) => {
            const added = await addStep(mainTaskId, text)
            if (added) toast('Passo adicionado ao banco.')
            return added
          }}
          onClose={() => setAddStepFor(null)}
        />
        <DeleteMiniTaskDialog
          miniTask={deleteMiniTaskTarget}
          mainTask={deleteMiniTaskTarget ? getMainTask(deleteMiniTaskTarget.mainTaskId) : undefined}
          isLastStep={deleteIsLastStep}
          onConfirm={(miniTaskId) =>
            requestDelete({
              kind: 'miniTask',
              id: miniTaskId,
              label: miniTasks.find((miniTask) => miniTask.id === miniTaskId)?.text ?? '',
            })
          }
          onClose={() => setDeleteId(null)}
        />
        <EditMainTaskDialog
          mainTask={editMainTaskId === null ? undefined : getMainTask(editMainTaskId)}
          steps={visibleMiniTasks.filter((miniTask) => miniTask.mainTaskId === editMainTaskId)}
          onSubmit={async (mainTaskId, input) => {
            const result = await editMainTask(mainTaskId, input)
            if (result.ok) {
              toast(result.savedOnServer ? 'Tarefa atualizada.' : 'Tarefa atualizada nesta tela (o servidor ainda não salva edições).', result.savedOnServer ? 'success' : 'info')
            }
            return result
          }}
          onClose={() => setEditMainTaskId(null)}
        />
        <DeleteMainTaskDialog
          mainTask={deleteMainTaskTarget}
          steps={miniTasks.filter((miniTask) => miniTask.mainTaskId === deleteMainTaskId)}
          onConfirm={(mainTaskId) =>
            requestDelete({ kind: 'mainTask', id: mainTaskId, label: getMainTask(mainTaskId)?.name ?? '' })
          }
          onClose={() => setDeleteMainTaskId(null)}
        />
      </div>
        <PhotoPromptDialog
          miniTask={miniTasks.find((miniTask) => miniTask.id === photoPrompt.promptId)}
          onClose={photoPrompt.close}
          onTurnOff={photoPrompt.turnOff}
        />
        {pendingDelete ? (
          <UndoToast
            message={`${pendingDelete.kind === 'mainTask' ? 'Tarefa' : 'Passo'} “${pendingDelete.label}” excluíd${pendingDelete.kind === 'mainTask' ? 'a' : 'o'}.`}
            toastKey={`delete-${pendingDelete.id}`}
            onUndo={undoDelete}
          />
        ) : justDone ? (
          <UndoToast
            message={`“${justDone.text}” concluída. Está em Perfil › Concluídas.`}
            toastKey={`done-${justDone.id}`}
            onUndo={undoDone}
          />
        ) : null}
        <AppBottomNav />
      </MainTaskMenuContext.Provider>
    </MiniTaskMenuContext.Provider>
  )
}
