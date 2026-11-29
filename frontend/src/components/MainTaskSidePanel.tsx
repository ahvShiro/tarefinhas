import { XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { CreateMainTaskResult } from '@/controllers/tasksContext'
import type { MainTaskInput } from '@/models/mainTaskInput'
import { MainTaskForm, type MainTaskFormDraft } from './MainTaskForm'

interface MainTaskSidePanelProps {
  /** The color the task will have (it is already on the draft in the bank). */
  color: string
  onSubmit: (input: MainTaskInput) => Promise<CreateMainTaskResult>
  onDraftChange: (draft: MainTaskFormDraft) => void
  onClose: () => void
}

/**
 * "Nova tarefa" on wide screens: a panel on the right of the task bank, so the bank stays in view and the draft
 * of the task takes shape there while the person writes. Esc or the X closes it.
 */
export function MainTaskSidePanel({ color, onSubmit, onDraftChange, onClose }: MainTaskSidePanelProps) {
  return (
    <aside
      aria-label="Nova tarefa"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.defaultPrevented) onClose()
      }}
      className="flex w-[min(30rem,40vw)] shrink-0 flex-col border-l bg-card animate-in fade-in-0 slide-in-from-right-4 duration-200 motion-reduce:animate-none"
    >
      <header className="flex items-start justify-between gap-2 border-b px-4 py-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="flex items-center gap-2 font-heading font-medium">
            <span className="size-2.5 rounded-full" style={{ backgroundColor: color }} aria-hidden />
            Nova tarefa
          </h2>
          <p className="text-xs text-muted-foreground">Ela vai se formando no banco enquanto você escreve.</p>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Fechar (Esc)" title="Fechar (Esc)">
          <XIcon />
        </Button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <MainTaskForm onSubmit={onSubmit} onDone={onClose} onDraftChange={onDraftChange} color={color} />
      </div>
    </aside>
  )
}
