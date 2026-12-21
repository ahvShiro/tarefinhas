import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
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
  uploadProfilePhotoRequest,
  type ApiUser,
} from '@/models/repositories/authApi'
import { clearLegacyPhoto, clearLegacyStorage, loadLegacyPhoto } from '@/models/repositories/sessionStorage'
import {
  AuthContext,
  type AuthContextValue,
  type DeleteAccountResult,
  type PasswordChangeResult,
  type PhotoResult,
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
  // The cookie is out of reach of scripts: only the API knows whether someone is in. Wait for it before deciding.
  const [restoring, setRestoring] = useState(true)
  const [justSignedOut, setJustSignedOut] = useState(false)

  useEffect(() => {
    clearLegacyStorage()
    // Any request that finds the session over (401) signs the person out of the screen too.
    setUnauthorizedHandler(() => setUser(null))
    let cancelled = false
    fetchCurrentUser()
      .then((current) => {
        if (!cancelled) setUser(current)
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
  const profile = useMemo(
    () => (user ? { name: user.name, email: user.email, photo: photoUpdatedAt && profilePhotoUrl(photoUpdatedAt) } : null),
    [user, photoUpdatedAt],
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
        if (!cancelled) setUser(updated)
      })
      .catch(() => {
        // Kept in the browser for the next try.
      })
    return () => {
      cancelled = true
    }
  }, [userId, hasApiPhoto])

  const enter = useCallback((current: ApiUser) => {
    setUser(current)
    setJustSignedOut(false)
  }, [])

  const signIn = useCallback(
    async (input: SignInInput): Promise<SignInResult> => {
      const validation = validateSignIn(input)
      if (!validation.ok) return validation
      try {
        enter(await signInRequest(validation.cleaned))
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
        enter(await signUpRequest(validation.cleaned))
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
      setUser(await uploadProfilePhotoRequest(file, file.name))
      return { ok: true }
    } catch (error) {
      return { ok: false, message: firstMessage(error) }
    }
  }, [])

  const removeProfilePhoto = useCallback(async (): Promise<PhotoResult> => {
    try {
      await deleteProfilePhotoRequest()
      setUser((current) => current && { id: current.id, name: current.name, email: current.email })
      return { ok: true }
    } catch (error) {
      return { ok: false, message: firstMessage(error) }
    }
  }, [])

  const updateName = useCallback(async (name: string): Promise<UpdateNameResult> => {
    const cleaned = name.trim()
    if (cleaned === '') return { ok: false, message: 'Informe seu nome.' }
    try {
      setUser(await updateCurrentUser(cleaned))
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

  const accountEmail = user?.email ?? ''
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
        enter(await restoreAccountRequest(validation.cleaned))
        return { ok: true }
      } catch (error) {
        return { ok: false, message: firstMessage(error) }
      }
    },
    [enter],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      profile,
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
