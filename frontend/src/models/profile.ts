/** The person who is in the app, as the screens see them. It has no password. */
export interface Profile {
  name: string
  email: string
  /** Address of the chosen photo (served by the API). Undefined shows the default cat. */
  photo?: string
}

/** The photo that every account has until the person chooses another. A file in `public/`. */
export const DEFAULT_PHOTO_URL = '/default-cat.svg'

// The backend checks the photo, cuts it and scales it (`ProfilePhotoProcessor`). The checks below only spare the
// person from sending a file the backend will refuse: same limit and same messages as the backend.

/** Same as `ProfilePhotoService.MAX_FILE_BYTES` in the backend. */
export const MAX_PHOTO_FILE_BYTES = 10 * 1024 * 1024

/** Image types the backend reads, for the file picker and the check below. */
export const ACCEPTED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** Why the backend would refuse this file, or undefined. An unknown type (empty) is left to the backend. */
export function profilePhotoFileError(file: { type: string; size: number }): string | undefined {
  if (file.type !== '' && !ACCEPTED_PHOTO_TYPES.includes(file.type)) return 'Use uma imagem JPEG, PNG ou WebP.'
  if (file.size > MAX_PHOTO_FILE_BYTES) return 'A imagem é grande demais. Use uma de até 10 MB.'
  return undefined
}
