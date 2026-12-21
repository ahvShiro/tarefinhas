import { useState, type ComponentProps } from 'react'
import { DEFAULT_PHOTO_URL } from '@/models/profile'

/**
 * The profile photo, or the default cat when there is none. The photo comes from the API: if it fails to load (server
 * off, storage down), the cat shows instead of a broken image.
 */
export function ProfilePhotoImage({ photo, ...props }: Omit<ComponentProps<'img'>, 'src'> & { photo?: string }) {
  // The address that failed. A new photo has a new address, so it is tried again.
  const [failed, setFailed] = useState<string | null>(null)
  const src = photo && photo !== failed ? photo : DEFAULT_PHOTO_URL
  return <img {...props} src={src} onError={() => photo && setFailed(photo)} />
}
