const LEGACY_TOKEN_KEY = 'tarefinhas.token'
const LEGACY_DATABASE = 'tarefinhas'
const PHOTO_KEY_PREFIX = 'tarefinhas.photo.'

/**
 * Removes what older versions kept in this browser: the token (now in an HttpOnly cookie) and the IndexedDB tasks
 * (now in the API). Leaving them would let anyone with this browser read them.
 */
export function clearLegacyStorage(): void {
  try {
    window.localStorage.removeItem(LEGACY_TOKEN_KEY)
  } catch {
    // Blocked storage: there is nothing saved either.
  }
  try {
    window.indexedDB?.deleteDatabase(LEGACY_DATABASE)
  } catch {
    // Same as above.
  }
}

// Older versions kept the profile photo in this browser (an image data URL per account id). It now lives in the API:
// the AuthProvider sends an old photo once and removes it from here.

/** The photo an older version kept in this browser for the account, as an image, or undefined. */
export function loadLegacyPhoto(userId: string): Blob | undefined {
  let dataUrl: string | null
  try {
    dataUrl = window.localStorage.getItem(PHOTO_KEY_PREFIX + userId)
  } catch {
    return undefined
  }
  const match = dataUrl === null ? null : /^data:(image\/[a-z+.-]+);base64,(.+)$/.exec(dataUrl)
  if (!match) return undefined
  try {
    const binary = window.atob(match[2])
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
    return new Blob([bytes], { type: match[1] })
  } catch {
    return undefined
  }
}

/** Removes the old browser copy of the photo of the account. */
export function clearLegacyPhoto(userId: string): void {
  try {
    window.localStorage.removeItem(PHOTO_KEY_PREFIX + userId)
  } catch {
    // Blocked storage: there is nothing to remove either.
  }
}
