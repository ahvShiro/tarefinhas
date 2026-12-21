import type { DeleteAccountInput, PasswordChangeInput, SignInInput, SignUpInput } from '../auth'
import { parsePreferences, type Preferences, type PreferencesChange } from '../preferences'
import { apiUrl, request } from './apiClient'

/** What the API says about the person. `GET /users/me`. */
export interface ApiUser {
  id: string
  name: string
  email: string
  /** When the profile photo last changed (ISO date); undefined when there is none (the default cat). */
  photoUpdatedAt?: string
  /** The person's preferences, kept in the account. */
  preferences: Preferences
}

/** The person as the API sends it: `photoUpdatedAt` is null when there is no photo. */
interface RawUser {
  id: string
  name: string
  email: string
  photoUpdatedAt?: string | null
  preferences?: unknown
}

function toUser(raw: RawUser): ApiUser {
  const { id, name, email, photoUpdatedAt } = raw
  // Checked like any outside data: a value out of the limits gets the default.
  const preferences = parsePreferences(raw.preferences)
  return photoUpdatedAt ? { id, name, email, photoUpdatedAt, preferences } : { id, name, email, preferences }
}

/** `POST /auth/sign-in`. The backend sets the token cookie and answers with the person. */
export async function signInRequest(input: SignInInput): Promise<ApiUser> {
  return toUser(await request<RawUser>('/auth/sign-in', { method: 'POST', body: input, public: true }))
}

/** `POST /auth/sign-up`. The person is signed in at once: the backend sets the token cookie. */
export async function signUpRequest(input: SignUpInput): Promise<ApiUser> {
  return toUser(await request<RawUser>('/auth/sign-up', { method: 'POST', body: input, public: true }))
}

/** `POST /auth/sign-out`. The backend expires the token cookie. */
export function signOutRequest(): Promise<void> {
  return request<void>('/auth/sign-out', { method: 'POST', public: true })
}

/** `GET /users/me`. 401 when nobody is signed in in this browser. */
export async function fetchCurrentUser(): Promise<ApiUser> {
  return toUser(await request<RawUser>('/users/me', { public: true }))
}

/** `PUT /users/me`. Only the name can change. */
export async function updateCurrentUser(name: string): Promise<ApiUser> {
  return toUser(await request<RawUser>('/users/me', { method: 'PUT', body: { name } }))
}

/**
 * `PUT /users/me/photo`. Sends the image as it is: the backend checks it, cuts the centered square, scales it and
 * saves it as JPEG. Answers with the person and the new `photoUpdatedAt`. A refused image is a 400 on `photo`.
 */
export async function uploadProfilePhotoRequest(image: Blob, fileName = 'foto'): Promise<ApiUser> {
  const body = new FormData()
  body.append('photo', image, fileName)
  return toUser(await request<RawUser>('/users/me/photo', { method: 'PUT', body }))
}

/**
 * `PATCH /users/me/preferences`. Only the fields in `change` go (a missing one keeps its value; null removes the daily
 * goal or the cover color). Answers with every preference as the account has them now.
 */
export async function updatePreferencesRequest(change: PreferencesChange): Promise<Preferences> {
  return parsePreferences(await request<unknown>('/users/me/preferences', { method: 'PATCH', body: change }))
}

/** `DELETE /users/me/photo`. Back to the default cat. */
export function deleteProfilePhotoRequest(): Promise<void> {
  return request<void>('/users/me/photo', { method: 'DELETE' })
}

/**
 * Address of the profile photo (`GET /users/me/photo`), for an `<img>`. The version makes a new photo a new address,
 * so the browser keeps each one in cache (the backend sends it as immutable). The token cookie goes with it.
 */
export function profilePhotoUrl(photoUpdatedAt: string): string {
  return apiUrl(`/users/me/photo?v=${encodeURIComponent(photoUpdatedAt)}`)
}

/**
 * `PUT /users/me/password`. The backend answers with a new token cookie, so this browser stays signed in, and every
 * older token stops working (other devices are signed out). A wrong current password is a 400 on `currentPassword`.
 */
export function changePasswordRequest(input: PasswordChangeInput): Promise<void> {
  return request<void>('/users/me/password', { method: 'PUT', body: input })
}

/**
 * `DELETE /users/me` with the e-mail and password. The backend marks the account as deleted, ends every session and
 * expires the cookie. The account can be restored for 7 days (`restoreAccountRequest`); then it is removed for good.
 * A wrong e-mail or password is a 400 on its field.
 */
export function deleteAccountRequest(input: DeleteAccountInput): Promise<void> {
  return request<void>('/users/me', { method: 'DELETE', body: input })
}

/** Key of the 409 that sign-in answers for the right password of a deleted account that can still be restored. */
export const PENDING_DELETION_ERROR_KEY = 'accountDeletion'

/** `POST /auth/restore`. Takes back a deleted account in its 7 days and signs in (same body and answer as sign-in). */
export async function restoreAccountRequest(input: SignInInput): Promise<ApiUser> {
  return toUser(await request<RawUser>('/auth/restore', { method: 'POST', body: input, public: true }))
}
