import { useAuth } from './useAuth'

/** The small choices of the person who is in (kept in the account), and a way to change some of them. */
export function usePreferences() {
  const { preferences, updatePreferences } = useAuth()
  return { preferences, update: updatePreferences }
}
