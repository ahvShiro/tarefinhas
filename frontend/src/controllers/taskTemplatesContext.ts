import { createContext } from 'react'
import type { TaskTemplate, TemplateInput } from '@/models/taskTemplate'

export type TemplateResult = { ok: true } | { ok: false; message: string }

export interface TaskTemplatesContextValue {
  /** Newest first. */
  templates: TaskTemplate[]
  loading: boolean
  /** Why the list did not load, or null. */
  loadError: string | null
  /** Saves a template (the API refuses past 50, with the message). */
  save(input: TemplateInput): Promise<TemplateResult>
  remove(templateId: string): Promise<TemplateResult>
}

export const TaskTemplatesContext = createContext<TaskTemplatesContextValue | null>(null)
