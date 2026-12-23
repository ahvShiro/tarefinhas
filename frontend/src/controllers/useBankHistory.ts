import { useEffect, useState } from 'react'
import { BankHistoryError, fetchBankHistory, type BankHistory } from '@/models/repositories/bankHistoryApi'
import { endOfDay } from '@/models/bankHistory'
import { useAuth } from './useAuth'

type Answer = { key: string; history: BankHistory } | { key: string; error: string }

/**
 * The task bank at the end of `day` (`YYYY-MM-DD`, this device's time zone), from the API. Loads again when the day
 * or the account changes; an answer for an older day is ignored, so a fast click through the calendar never shows
 * the wrong day.
 */
export function useBankHistory(day: string) {
  const { accountId } = useAuth()
  const key = `${accountId}:${day}`
  const [answer, setAnswer] = useState<Answer | null>(null)

  useEffect(() => {
    if (accountId === null) return
    let cancelled = false
    fetchBankHistory(endOfDay(day))
      .then((history) => {
        if (!cancelled) setAnswer({ key, history })
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setAnswer({
          key,
          error: error instanceof BankHistoryError ? error.message : 'Não foi possível carregar o histórico.',
        })
      })
    return () => {
      cancelled = true
    }
  }, [accountId, day, key])

  const current = answer?.key === key ? answer : null
  return {
    loading: current === null,
    error: current !== null && 'error' in current ? current.error : null,
    history: current !== null && 'history' in current ? current.history : undefined,
  }
}
