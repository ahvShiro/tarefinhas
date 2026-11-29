import { useCallback, useSyncExternalStore } from 'react'
import { preferenceStore, type Preferences } from '@/models/repositories/preferenceStore'
import { useAuth } from './useAuth'

/** The small choices of the person who is in (kept in this browser), and a way to change some of them. */
export function usePreferences() {
  const { accountId } = useAuth()
  const preferences = useSyncExternalStore(preferenceStore.subscribe, () => preferenceStore.get(accountId))

  const update = useCallback(
    (change: Partial<Preferences>) =>
      accountId === null ? false : preferenceStore.set(accountId, { ...preferenceStore.get(accountId), ...change }),
    [accountId],
  )

  return { preferences, update }
}
