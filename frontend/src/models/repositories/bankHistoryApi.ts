import { ApiError, request } from './apiClient'
import { toSnapshot, type ApiMiniTaskGroup } from './tasksApi'
import type { TaskSnapshot } from './types'

// Perfil › Histórico: the task bank at a past moment (`GET /bank-history`), built by the backend from the step events.

interface ApiBankHistory {
  exactSince: string | null
  groups: ApiMiniTaskGroup[]
}

/** The steps that were in the bank (texts, names and deadlines as they are now) and when the history became exact. */
export interface BankHistory extends TaskSnapshot {
  /** Before this moment the history is guessed. Undefined: exact all along. */
  exactSince?: string
}

export class BankHistoryError extends Error {
  constructor(message: string, options?: { cause: unknown }) {
    super(message, options)
    this.name = 'BankHistoryError'
  }
}

/** The bank at `at` (sent as a UTC instant, so the backend needs no time zone). */
export async function fetchBankHistory(at: Date): Promise<BankHistory> {
  try {
    const answer = await request<ApiBankHistory>(`/bank-history?at=${encodeURIComponent(at.toISOString())}`)
    return { ...toSnapshot(answer.groups), exactSince: answer.exactSince ?? undefined }
  } catch (error) {
    throw new BankHistoryError(
      error instanceof ApiError ? error.message : 'Não foi possível carregar o histórico. Tente de novo.',
      { cause: error },
    )
  }
}
