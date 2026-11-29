import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { CircleAlertIcon, CircleCheckIcon, InfoIcon, XIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ToastContext, type Toast, type ToastContextValue, type ToastKind } from './toastContext'

const MAX_TOASTS = 3
const DURATION_MS: Record<ToastKind, number> = { success: 3500, info: 3500, error: 6000 }

/**
 * Short messages for the whole app (S1), at the bottom right (on a phone, above the bottom menu). At most 3 at a
 * time; each goes away by itself, or with its X. The icon and the words say what happened, never the color alone.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((toast) => toast.id !== id))
  }, [])

  const toast = useCallback(
    (text: string, kind: ToastKind = 'success') => {
      const id = nextId.current
      nextId.current += 1
      setToasts((list) => [...list, { id, text, kind }].slice(-MAX_TOASTS))
      window.setTimeout(() => dismiss(id), DURATION_MS[kind])
    },
    [dismiss],
  )

  const value = useMemo<ToastContextValue>(() => ({ toast }), [toast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-3 bottom-20 left-3 z-[60] flex flex-col items-end gap-2 md:bottom-4 md:left-auto"
      >
        {toasts.map((item) => {
          const Icon = item.kind === 'error' ? CircleAlertIcon : item.kind === 'info' ? InfoIcon : CircleCheckIcon
          return (
            <div
              key={item.id}
              role={item.kind === 'error' ? 'alert' : 'status'}
              className="pointer-events-auto flex w-full max-w-sm items-start gap-2 rounded-xl border bg-popover px-3 py-2.5 text-sm text-popover-foreground shadow-lg animate-in fade-in-0 slide-in-from-bottom-2 motion-reduce:animate-none"
            >
              <Icon
                aria-hidden
                className={cn(
                  'mt-0.5 size-4 shrink-0',
                  item.kind === 'success' && 'text-emerald-600 dark:text-emerald-400',
                  item.kind === 'error' && 'text-destructive',
                  item.kind === 'info' && 'text-muted-foreground',
                )}
              />
              <span className="min-w-0 flex-1">{item.text}</span>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Fechar aviso"
                className="-m-1 grid size-6 shrink-0 place-content-center rounded text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-3.5"
              >
                <XIcon />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}
