import { createContext } from 'react'

export type ToastKind = 'success' | 'error' | 'info'

export interface Toast {
  id: number
  text: string
  kind: ToastKind
}

export interface ToastContextValue {
  /** Shows a short message for a few seconds (S1). Errors stay a little longer. */
  toast(text: string, kind?: ToastKind): void
}

export const ToastContext = createContext<ToastContextValue | null>(null)
