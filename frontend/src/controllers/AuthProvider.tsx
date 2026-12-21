import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  validateDeleteAccount,
  validatePasswordChange,
  validateSignIn,
  validateSignUp,
  type DeleteAccountErrors,
  type DeleteAccountInput,
  type PasswordChangeErrors,
  type PasswordChangeInput,
  type SignInErrors,
  type SignInInput,
  type SignUpErrors,
  type SignUpInput,
} from '@/models/auth'
import {
  DEFAULT_PREFERENCES,
  isDefaultPreferences,
  type Preferences,
  type PreferencesChange,
} from '@/models/preferences'
import { profilePhotoFileError } from '@/models/profile'
import { ApiError, FORM_ERROR_KEY, setUnauthorizedHandler } from '@/models/repositories/apiClient'
import {
  changePasswordRequest,
  deleteAccountRequest,
  deleteProfilePhotoRequest,
  fetchCurrentUser,
  PENDING_DELETION_ERROR_KEY,
  profilePhotoUrl,
  restoreAccountRequest,
  signInRequest,
  signOutRequest,
  signUpRequest,
  updateCurrentUser,
  updatePreferencesRequest,
  uploadProfilePhotoRequest,
  type ApiUser,
} from '@/models/repositories/authApi'
import {
  clearLegacyPhoto,
  clearLegacyPreferences,
  clearLegacyStorage,
  loadLegacyPhoto,
  loadLegacyPreferences,
} from '@/models/repositories/sessionStorage'
import {
  AuthContext,
  type AuthContextValue,
  type DeleteAccountResult,
  type PasswordChangeResult,
  type PhotoResult,
  type PreferencesResult,
  type RestoreAccountResult,
  type SignInResult,
  type SignUpResult,
  type UpdateNameResult,
} from './authContext'

const GENERIC_ERROR = 'Não foi possível concluir. Tente de novo.'

// Accounts live in the backend (`/auth/sign-in`, `/auth/sign-up`, `/users/me`). The backend keeps the token in an
// HttpOnly cookie, so page scripts never see it and a reload keeps the person in. The profile photo is in the API too
// (`/users/me/photo`); the screens get its address.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<ApiUser | null>(null)
  // The preferences the account has, as the API last said (see updatePreferences).
  const savedPreferences = useRef<Preferences>(DEFAULT_PREFERENCES)
  // The cookie is out of reach of scripts: only the API knows whether someone is in. Wait for it before deciding.
  const [restoring, setRestoring] = useState(true)
  const [justSignedOut, setJustSignedOut] = useState(false)

  useEffect(() => {
    clearLegacyStorage()
    // Any request that finds the session over (401) signs the person out of the screen too.
    setUnauthorizedHandler(() => setUser(null))
    let cancelled = false
    fetchCurrentUser()
      .then(withLegacyPreferences)
      .then((current) => {
        if (cancelled) return
        savedPreferences.current = current.preferences
        setUser(current)
      })
      .catch(() => {
        // 401: nobody is in. No answer: the person enters again when the API is back.
      })
      .finally(() => {
        if (!cancelled) setRestoring(false)
      })
    return () => {
      cancelled = true
      setUnauthorizedHandler(null)
    }
  }, [])

  const userId = user?.id
  const photoUpdatedAt = user?.photoUpdatedAt
  const userName = user?.name
  const userEmail = user?.email
  // Built from its own fields, so a preference change does not make a new profile for the screens that show it.
  const profile = useMemo(
    () =>
      userName !== undefined && userEmail !== undefined
        ? { name: userName, email: userEmail, photo: photoUpdatedAt && profilePhotoUrl(photoUpdatedAt) }
        : null,
    [userName, userEmail, photoUpdatedAt],
  )

  // A photo that an older version kept in this browser goes to the API once, unless the account already has one
  // there; then the browser copy is removed. A failure keeps it, and the next opening tries again. Sending it twice
  // (React's development double run) only saves the same photo twice.
  const hasApiPhoto = photoUpdatedAt !== undefined
  useEffect(() => {
    if (userId === undefined) return
    const legacy = loadLegacyPhoto(userId)
    if (!legacy) return
    if (hasApiPhoto) {
      clearLegacyPhoto(userId)
      return
    }
    let cancelled = false
    uploadProfilePhotoRequest(legacy)
      .then((updated) => {
        clearLegacyPhoto(userId)
        if (!cancelled) setUser((current) => keepPreferences(current, updated))
      })
      .catch(() => {
        // Kept in the browser for the next try.
      })
    return () => {
      cancelled = true
    }
  }, [userId, hasApiPhoto])

  const enter = useCallback((current: ApiUser) => {
    savedPreferences.current = current.preferences
    setUser(current)
    setJustSignedOut(false)
  }, [])

  const signIn = useCallback(
    async (input: SignInInput): Promise<SignInResult> => {
      const validation = validateSignIn(input)
      if (!validation.ok) return validation
      try {
        enter(await withLegacyPreferences(await signInRequest(validation.cleaned)))
        return { ok: true }
      } catch (error) {
        const pendingDeletion = error instanceof ApiError ? error.errors[PENDING_DELETION_ERROR_KEY] : undefined
        if (pendingDeletion !== undefined) return { ok: false, errors: {}, pendingDeletion }
        return { ok: false, errors: signInErrors(error) }
      }
    },
    [enter],
  )

  const signUp = useCallback(
    async (input: SignUpInput): Promise<SignUpResult> => {
      const validation = validateSignUp(input)
      if (!validation.ok) return validation
      try {
        enter(await withLegacyPreferences(await signUpRequest(validation.cleaned)))
        return { ok: true }
      } catch (error) {
        return { ok: false, errors: signUpErrors(error) }
      }
    },
    [enter],
  )

  const signOut = useCallback(async () => {
    try {
      // The cookie is HttpOnly: only the backend can remove it.
      await signOutRequest()
    } catch {
      // No answer: the screen signs out anyway. The cookie expires with the token (24 h).
    }
    setUser(null)
    setJustSignedOut(true)
  }, [])

  const uploadProfilePhoto = useCallback(async (file: File): Promise<PhotoResult> => {
    const refused = profilePhotoFileError(file)
    if (refused) return { ok: false, message: refused }
    try {
      const updated = await uploadProfilePhotoRequest(file, file.name)
      setUser((current) => keepPreferences(current, updated))
      return { ok: true }
    } catch (error) {
      return { ok: false, message: firstMessage(error) }
    }
  }, [])

  const removeProfilePhoto = useCallback(async (): Promise<PhotoResult> => {
    try {
      await deleteProfilePhotoRequest()
      setUser(
        (current) =>
          current && { id: current.id, name: current.name, email: current.email, preferences: current.preferences },
      )
      return { ok: true }
    } catch (error) {
      return { ok: false, message: firstMessage(error) }
    }
  }, [])

  const updateName = useCallback(async (name: string): Promise<UpdateNameResult> => {
    const cleaned = name.trim()
    if (cleaned === '') return { ok: false, message: 'Informe seu nome.' }
    try {
      const updated = await updateCurrentUser(cleaned)
      setUser((current) => keepPreferences(current, updated))
      return { ok: true }
    } catch (error) {
      // A 401 already signed the person out (setUnauthorizedHandler).
      return { ok: false, message: firstMessage(error) }
    }
  }, [])

  const changePassword = useCallback(async (input: PasswordChangeInput): Promise<PasswordChangeResult> => {
    const validation = validatePasswordChange(input)
    if (!validation.ok) return validation
    try {
      await changePasswordRequest(input)
      return { ok: true }
    } catch (error) {
      return { ok: false, ...passwordChangeErrors(error) }
    }
  }, [])

  // Each change shows at once and its PATCH goes after the ones before it, so the account ends with the last choice
  // even after quick clicks on the daily goal's + and −. Only the answer to the newest change updates the screen; a
  // failure of the newest one puts back what the account has (the last answer that arrived).
  const preferencesQueue = useRef<Promise<unknown>>(Promise.resolve())
  const newestPreferencesChange = useRef(0)

  const updatePreferences = useCallback(
    (change: PreferencesChange): Promise<PreferencesResult> => {
      const changeNumber = ++newestPreferencesChange.current
      setUser((current) => current && { ...current, preferences: { ...current.preferences, ...change } })
      const send = () => updatePreferencesRequest(change)
      const sent = preferencesQueue.current.then(send, send)
      preferencesQueue.current = sent
      return sent.then(
        (saved): PreferencesResult => {
          savedPreferences.current = saved
          if (changeNumber === newestPreferencesChange.current) {
            setUser((current) => current && { ...current, preferences: saved })
          }
          return { ok: true }
        },
        (error: unknown): PreferencesResult => {
          if (changeNumber === newestPreferencesChange.current) {
            setUser((current) => current && { ...current, preferences: savedPreferences.current })
          }
          return { ok: false, message: firstMessage(error) }
        },
      )
    },
    [],
  )

  const accountEmail = userEmail ?? ''
  const deleteAccount = useCallback(
    async (input: DeleteAccountInput): Promise<DeleteAccountResult> => {
      const validation = validateDeleteAccount(input, accountEmail)
      if (!validation.ok) return validation
      try {
        // The API expired the cookie. What the browser keeps for the account (templates, preferences) stays: the
        // person may restore the account in the next 7 days.
        await deleteAccountRequest(validation.cleaned)
        setUser(null)
        setJustSignedOut(true)
        return { ok: true }
      } catch (error) {
        return { ok: false, ...deleteAccountErrors(error) }
      }
    },
    [accountEmail],
  )

  const restoreAccount = useCallback(
    async (input: SignInInput): Promise<RestoreAccountResult> => {
      const validation = validateSignIn(input)
      if (!validation.ok) return { ok: false, message: Object.values(validation.errors)[0] ?? GENERIC_ERROR }
      try {
        enter(await withLegacyPreferences(await restoreAccountRequest(validation.cleaned)))
        return { ok: true }
      } catch (error) {
        return { ok: false, message: firstMessage(error) }
      }
    },
    [enter],
  )

  const preferences = user?.preferences ?? DEFAULT_PREFERENCES

  const value = useMemo<AuthContextValue>(
    () => ({
      profile,
      preferences,
      updatePreferences,
      accountId: userId ?? null,
      restoring,
      justSignedOut,
      signIn,
      signUp,
      signOut,
      uploadProfilePhoto,
      removeProfilePhoto,
      updateName,
      changePassword,
      deleteAccount,
      restoreAccount,
    }),
    [
      profile,
      preferences,
      updatePreferences,
      userId,
      restoring,
      justSignedOut,
      signIn,
      signUp,
      signOut,
      uploadProfilePhoto,
      removeProfilePhoto,
      updateName,
      changePassword,
      deleteAccount,
      restoreAccount,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/**
 * The person from an answer about the name or the photo, with the preferences the screen has: those change only
 * through `updatePreferences`, and an answer that left before a preference change would bring the old ones back.
 */
function keepPreferences(current: ApiUser | null, updated: ApiUser): ApiUser {
  return current && current.id === updated.id ? { ...updated, preferences: current.preferences } : updated
}

/**
 * Preferences an older version kept in this browser go to the account once, if the account has only the defaults
 * (nothing chosen yet); otherwise the account's win. Either way they leave the browser. A failure keeps them there for
 * the next sign-in and lets the person in with what the account has.
 */
async function withLegacyPreferences(user: ApiUser): Promise<ApiUser> {
  const legacy = loadLegacyPreferences(user.id)
  if (legacy === undefined) return user
  if (!isDefaultPreferences(user.preferences) || isDefaultPreferences(legacy)) {
    clearLegacyPreferences(user.id)
    return user
  }
  try {
    const preferences = await updatePreferencesRequest(legacy)
    clearLegacyPreferences(user.id)
    return { ...user, preferences }
  } catch {
    return user
  }
}

function firstMessage(error: unknown): string {
  return error instanceof ApiError ? (Object.values(error.errors)[0] ?? GENERIC_ERROR) : GENERIC_ERROR
}

/** Errors of the sign-in form: by field when the API says the field, and the rest (wrong password) under the password. */
function signInErrors(error: unknown): SignInErrors {
  if (!(error instanceof ApiError)) return { password: GENERIC_ERROR }
  const { email, password, [FORM_ERROR_KEY]: form } = error.errors
  const errors: SignInErrors = { email, password: password ?? form }
  return email === undefined && errors.password === undefined ? { password: firstMessage(error) } : errors
}

/** Errors of the password form: by field when the API says the field; the rest (server off) as a message. */
function passwordChangeErrors(error: unknown): { errors: PasswordChangeErrors; message?: string } {
  if (!(error instanceof ApiError)) return { errors: {}, message: GENERIC_ERROR }
  const errors: PasswordChangeErrors = {}
  for (const field of ['currentPassword', 'newPassword', 'newPasswordConfirmation'] as const) {
    const message = error.errors[field]
    if (message !== undefined) errors[field] = message
  }
  return Object.keys(errors).length > 0 ? { errors } : { errors, message: firstMessage(error) }
}

/** Errors of the delete-account form: by field when the API says the field; the rest (server off) as a message. */
function deleteAccountErrors(error: unknown): { errors: DeleteAccountErrors; message?: string } {
  if (!(error instanceof ApiError)) return { errors: {}, message: GENERIC_ERROR }
  const errors: DeleteAccountErrors = {}
  for (const field of ['email', 'password'] as const) {
    const message = error.errors[field]
    if (message !== undefined) errors[field] = message
  }
  return Object.keys(errors).length > 0 ? { errors } : { errors, message: firstMessage(error) }
}

/** Errors of the sign-up form. What belongs to no field (the server is off) goes under the e-mail. */
function signUpErrors(error: unknown): SignUpErrors {
  if (!(error instanceof ApiError)) return { email: GENERIC_ERROR }
  const { name, email, password, passwordConfirmation, [FORM_ERROR_KEY]: form } = error.errors
  const errors: SignUpErrors = { name, email: email ?? form, password, passwordConfirmation }
  const hasAny = Object.values(errors).some((message) => message !== undefined)
  return hasAny ? errors : { email: firstMessage(error) }
}
