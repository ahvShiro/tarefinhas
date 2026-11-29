import { useContext } from 'react'
import { ToastContext, type ToastContextValue } from './toastContext'

/** Short messages after an action ("Tarefa duplicada", "Foto enviada", errors). Without the provider, does nothing. */
export function useToast(): ToastContextValue {
  return useContext(ToastContext) ?? { toast: () => {} }
}
