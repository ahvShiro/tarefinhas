import { createContext } from 'react'
import type {
  DeleteAccountErrors,
  DeleteAccountInput,
  PasswordChangeErrors,
  PasswordChangeInput,
  SignInErrors,
  SignInInput,
  SignUpErrors,
  SignUpInput,
} from '@/models/auth'
import type { Preferences, PreferencesChange } from '@/models/preferences'
import type { Profile } from '@/models/profile'

/**
 * `pendingDeletion`: the e-mail and password are right, but the account was deleted and can still be restored. The
 * message says until when; the form offers "Recuperar conta" (`restoreAccount`).
 */
export type SignInResult = { ok: true } | { ok: false; errors: SignInErrors; pendingDeletion?: string }
export type SignUpResult = { ok: true } | { ok: false; errors: SignUpErrors }
export type UpdateNameResult = { ok: true } | { ok: false; message: string }
export type PasswordChangeResult =
  | { ok: true }
  | { ok: false; errors: PasswordChangeErrors; message?: string }
export type DeleteAccountResult =
  | { ok: true }
  | { ok: false; errors: DeleteAccountErrors; message?: string }
export type RestoreAccountResult = { ok: true } | { ok: false; message: string }
export type PhotoResult = { ok: true } | { ok: false; message: string }
export type PreferencesResult = { ok: true } | { ok: false; message: string }

export interface AuthContextValue {
  /** Who is in the app. Null before sign-in and after sign-out. */
  profile: Profile | null
  /** The preferences of the account that is in; the defaults when nobody is. */
  preferences: Preferences
  /**
   * Changes some preferences (`PATCH /users/me/preferences`). The screen shows the change at once; if the API refuses,
   * it goes back to what the account has and the result says why.
   */
  updatePreferences(change: PreferencesChange): Promise<PreferencesResult>
  /** Id of the account that is in (from the API), or null. Keys what the browser keeps per account. */
  accountId: string | null
  /** True while the app checks, at the start, whether the saved token still works. Do not decide on `profile` yet. */
  restoring: boolean
  /** True after the person chose to sign out, until the next sign-in. Then no screen is remembered to open next. */
  justSignedOut: boolean
  /** Signs in with the API (`POST /auth/sign-in`). The errors are the ones the API sent, by field. */
  signIn(input: SignInInput): Promise<SignInResult>
  /** Creates the account with the API (`POST /auth/sign-up`). The person is signed in at once. */
  signUp(input: SignUpInput): Promise<SignUpResult>
  /** Asks the API to remove the token cookie (`POST /auth/sign-out`), then signs out of the screen. */
  signOut(): Promise<void>
  /** Sends a new photo to the API (`PUT /users/me/photo`), which checks, cuts and scales it. */
  uploadProfilePhoto(file: File): Promise<PhotoResult>
  /** Goes back to the default cat (`DELETE /users/me/photo`). */
  removeProfilePhoto(): Promise<PhotoResult>
  /** Changes the name with the API (`PUT /users/me`). */
  updateName(name: string): Promise<UpdateNameResult>
  /** Changes the password with the API (`PUT /users/me/password`). Other devices are signed out. */
  changePassword(input: PasswordChangeInput): Promise<PasswordChangeResult>
  /**
   * Deletes the account with the API (`DELETE /users/me`, with the e-mail and password) and signs out. The account
   * can be restored for 7 days by signing in. What the browser keeps for the account stays, for a restore.
   */
  deleteAccount(input: DeleteAccountInput): Promise<DeleteAccountResult>
  /** Takes back a deleted account in its 7 days (`POST /auth/restore`) and signs in. */
  restoreAccount(input: SignInInput): Promise<RestoreAccountResult>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
