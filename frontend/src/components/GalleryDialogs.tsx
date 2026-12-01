import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatDay } from '@/models/stepAttachment'
import type { MainTask } from '@/models/mainTask'
import type { MiniTask } from '@/models/miniTask'
import { AttachButton, StepAttachmentStrip } from './StepAttachments'
import { useStepAttachments } from './useStepAttachments'

/** Deleting from the gallery is permanent, so the person confirms first. */
export function DeleteAttachmentsDialog({
  count,
  onConfirm,
  onClose,
}: {
  /** How many items. 0 closes the dialog. */
  count: number
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Dialog open={count > 0} onOpenChange={(open) => !open && onClose()}>
      {count > 0 && (
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{count === 1 ? 'Apagar este registro?' : `Apagar ${count} registros?`}</DialogTitle>
            <DialogDescription>
              {count === 1 ? 'Ele será apagado' : 'Eles serão apagados'} deste computador e não dá para desfazer. Os
              passos continuam feitos.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                onConfirm()
                onClose()
              }}
            >
              Apagar
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  )
}

/** "Sem registro": steps that are done but have nothing attached, each with "Anexar". */
export function StepsWithoutRecordsDialog({
  open,
  steps,
  onClose,
}: {
  open: boolean
  steps: { miniTask: MiniTask; mainTask: MainTask }[]
  onClose: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] content-start overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Sem registro ({steps.length})</DialogTitle>
          <DialogDescription>
            Passos feitos que ainda não têm foto, texto nem arquivo. Anexe algo de como você fez e entra na galeria.
          </DialogDescription>
        </DialogHeader>
        {steps.length === 0 ? (
          <p className="text-sm text-muted-foreground">Todos os passos feitos já têm algum registro.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {steps.map(({ miniTask, mainTask }) => (
              <MissingStep key={miniTask.id} miniTask={miniTask} mainTask={mainTask} />
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  )
}

function MissingStep({ miniTask, mainTask }: { miniTask: MiniTask; mainTask: MainTask }) {
  const photos = useStepAttachments(miniTask)
  return (
    <li
      className="flex flex-col gap-1.5 rounded-lg border-l-4 bg-card px-3 py-2 text-sm shadow-sm"
      style={{ borderLeftColor: mainTask.color }}
    >
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1">
          <span className="block break-words font-medium">{miniTask.text}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {mainTask.name}
            {miniTask.doneAt && ` · feito em ${formatDay(miniTask.doneAt)}`}
          </span>
        </span>
        <AttachButton state={photos} />
      </div>
      <StepAttachmentStrip state={photos} />
      {photos.error && <p className="text-xs text-destructive">{photos.error}</p>}
    </li>
  )
}
