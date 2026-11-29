// Loads the glass renderer (three.js) only when a bubble of the app shows, and tells the bubbles when it is ready.
// Without WebGL the status is "failed" and the bubbles keep their CSS look.
import { useEffect, useSyncExternalStore } from 'react'

type GlassModule = typeof import('./glassRenderer')
export type GlassStatus = 'idle' | 'loading' | 'ready' | 'failed'

let status: GlassStatus = 'idle'
let loaded: GlassModule | null = null
const listeners = new Set<() => void>()

function setStatus(next: GlassStatus) {
  status = next
  listeners.forEach((listener) => listener())
}

function load() {
  if (status !== 'idle') return
  status = 'loading'
  import('./glassRenderer')
    .then((module) => {
      loaded = module
      setStatus(module.glassSupported() ? 'ready' : 'failed')
    })
    .catch(() => setStatus('failed'))
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useGlassStatus(): GlassStatus {
  const current = useSyncExternalStore(subscribe, () => status, () => 'idle' as GlassStatus)
  useEffect(load, [])
  return current
}

export function getGlass(): GlassModule | null {
  return loaded
}
