import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createTemplate, deleteTemplate, listTemplates, TemplateStoreError } from '@/models/repositories/templatesApi'
import type { TaskTemplate, TemplateInput } from '@/models/taskTemplate'
import { TaskTemplatesContext, type TaskTemplatesContextValue, type TemplateResult } from './taskTemplatesContext'
import { useAuth } from './useAuth'

function messageOf(error: unknown): string {
  return error instanceof TemplateStoreError ? error.message : 'Não foi possível concluir. Tente de novo.'
}

/** The task templates of the person who is in: loads them once and keeps the list as they are saved and deleted. */
export function TaskTemplatesProvider({ children }: { children: ReactNode }) {
  const { accountId } = useAuth()
  const [templates, setTemplates] = useState<TaskTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  // Loads again when another account signs in. An answer for an older account is ignored.
  useEffect(() => {
    if (accountId === null) return
    let cancelled = false
    listTemplates()
      .then((loaded) => {
        if (cancelled) return
        setTemplates(loaded)
        setLoadError(null)
        setLoading(false)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setLoadError(messageOf(error))
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [accountId])

  const save = useCallback(async (input: TemplateInput): Promise<TemplateResult> => {
    try {
      const saved = await createTemplate(input)
      setTemplates((list) => [saved, ...list.filter((template) => template.id !== saved.id)])
      return { ok: true }
    } catch (error) {
      return { ok: false, message: messageOf(error) }
    }
  }, [])

  const remove = useCallback(async (templateId: string): Promise<TemplateResult> => {
    try {
      await deleteTemplate(templateId)
      setTemplates((list) => list.filter((template) => template.id !== templateId))
      return { ok: true }
    } catch (error) {
      return { ok: false, message: messageOf(error) }
    }
  }, [])

  const value = useMemo<TaskTemplatesContextValue>(
    () => ({ templates, loading, loadError, save, remove }),
    [templates, loading, loadError, save, remove],
  )

  return <TaskTemplatesContext.Provider value={value}>{children}</TaskTemplatesContext.Provider>
}
