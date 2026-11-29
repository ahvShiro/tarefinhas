import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { CreateMainTaskResult } from '@/controllers/tasksContext'
import type { MainTaskInput } from '@/models/mainTaskInput'
import { MainTaskForm } from './MainTaskForm'

interface MainTaskFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (input: MainTaskInput) => Promise<CreateMainTaskResult>
}

/** "Nova tarefa" in a dialog: phones and the pick screen. The overview on wide screens uses the side panel. */
export function MainTaskFormDialog({ open, onOpenChange, onSubmit }: MainTaskFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nova tarefa</DialogTitle>
          <DialogDescription>Cada passo vira uma miniTask no banco de tarefas.</DialogDescription>
        </DialogHeader>
        {/* Mounted only while open, so it starts empty each time. */}
        {open && <MainTaskForm onSubmit={onSubmit} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}
