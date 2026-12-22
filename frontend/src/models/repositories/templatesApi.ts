import { EFFORTS, type Effort } from '../mainTask'
import type { TaskTemplate, TemplateInput } from '../taskTemplate'
import { ApiError, request } from './apiClient'

// Task templates in the API (`/task-templates`). Null fields become undefined, as in the models.

interface ApiTaskTemplate {
  id: string
  name: string
  description: string
  steps: string[]
  effort: Effort
  deadlineDays: number | null
  createdAt: string
}

const GENERIC_ERROR = 'Não foi possível concluir. Tente de novo.'

/** A refused or failed request, with the message to show (the API's, or a generic one). */
export class TemplateStoreError extends Error {
  constructor(message: string, options?: { cause: unknown }) {
    super(message, options)
    this.name = 'TemplateStoreError'
  }
}

function toError(error: unknown): TemplateStoreError {
  return new TemplateStoreError(error instanceof ApiError ? error.message : GENERIC_ERROR, { cause: error })
}

function toTemplate(api: ApiTaskTemplate): TaskTemplate {
  return {
    id: api.id,
    name: api.name,
    description: api.description,
    steps: Array.isArray(api.steps) ? api.steps.filter((step): step is string => typeof step === 'string') : [],
    effort: EFFORTS.includes(api.effort) ? api.effort : 'medium',
    deadlineDays: api.deadlineDays ?? undefined,
    createdAt: api.createdAt,
  }
}

/** The account's templates, newest first. */
export async function listTemplates(): Promise<TaskTemplate[]> {
  try {
    return (await request<ApiTaskTemplate[]>('/task-templates')).map(toTemplate)
  } catch (error) {
    throw toError(error)
  }
}

/** Saves a template. Past 50 the API refuses (409) with the message to show. */
export async function createTemplate(input: TemplateInput): Promise<TaskTemplate> {
  try {
    return toTemplate(
      await request<ApiTaskTemplate>('/task-templates', {
        method: 'POST',
        body: {
          name: input.name,
          description: input.description,
          steps: input.steps,
          effort: input.effort,
          deadlineDays: input.deadlineDays ?? null,
        },
      }),
    )
  } catch (error) {
    throw toError(error)
  }
}

export async function deleteTemplate(templateId: string): Promise<void> {
  try {
    await request<void>(`/task-templates/${templateId}`, { method: 'DELETE' })
  } catch (error) {
    throw toError(error)
  }
}
