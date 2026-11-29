import { useEffect } from 'react'
import { Undo2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { UNDO_DELAY_MS } from './useUndoableDelete'

/**
 * "… Desfazer", at the bottom of the screen, with a bar that runs out in `UNDO_DELAY_MS`. Ctrl+Z also undoes.
 * `toastKey` restarts the bar for each new action. Nothing shows while `message` is null.
 */
export function UndoToast({
  message,
  toastKey,
  onUndo,
}: {
  message: string | null
  toastKey: string
  onUndo: () => void
}) {
  useEffect(() => {
    if (message === null) return
    function handleKeyDown(event: KeyboardEvent) {
      // Ctrl+Z in a text field undoes the typing, not this.
      const target = event.target
      if (target instanceof HTMLElement && target.closest('input, textarea')) return
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        onUndo()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [message, onUndo])

  if (message === null) return null

  return (
    <div
      role="status"
      className="fixed bottom-20 left-1/2 z-50 md:bottom-4 flex w-[min(28rem,calc(100%-2rem))] -translate-x-1/2 flex-col overflow-hidden rounded-xl bg-foreground text-background shadow-lg"
    >
      <div className="flex items-center gap-3 py-2 pr-2 pl-4 text-sm">
        <span className="min-w-0 flex-1 truncate">{message}</span>
        <Button size="sm" variant="secondary" onClick={onUndo} title="Desfazer (Ctrl+Z)">
          <Undo2Icon />
          Desfazer
        </Button>
      </div>
      <div
        key={toastKey}
        className="h-1 origin-left bg-background/60 motion-reduce:hidden"
        style={{ animation: `undo-countdown ${UNDO_DELAY_MS}ms linear forwards` }}
      />
    </div>
  )
}
