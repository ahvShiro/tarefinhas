import { useState, type ComponentProps, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { CheckIcon, CircleIcon, EyeIcon, EyeOffIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/controllers/useAuth'
import { useToast } from '@/controllers/useToast'
import { cn } from '@/lib/utils'
import {
  passwordRuleChecks,
  type DeleteAccountErrors,
  type DeleteAccountInput,
  type PasswordChangeErrors,
  type PasswordChangeInput,
} from '@/models/auth'

type PasswordFieldName = keyof PasswordChangeInput

/** Field order, used to put the focus on the first field with an error. */
const FIELD_ORDER: PasswordFieldName[] = ['currentPassword', 'newPassword', 'newPasswordConfirmation']

const EMPTY_INPUT: PasswordChangeInput = { currentPassword: '', newPassword: '', newPasswordConfirmation: '' }

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="text-xs text-destructive">
      {message}
    </p>
  )
}

/** Password input with the show/hide button, like `PasswordField` of the sign-in form, in the app's theme. */
function PasswordInput({ id, className, ...props }: Omit<ComponentProps<typeof Input>, 'type'> & { id: string }) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="relative">
      <Input id={id} type={visible ? 'text' : 'password'} className={cn('pr-9', className)} {...props} />
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
        aria-pressed={visible}
        aria-controls={id}
        className="absolute inset-y-0 right-0.5 my-auto text-muted-foreground"
      >
        {visible ? <EyeOffIcon aria-hidden="true" /> : <EyeIcon aria-hidden="true" />}
      </Button>
    </div>
  )
}

/** The strong-password rule as a list that ticks each part while the person types. */
function PasswordRuleList({ id, password }: { id: string; password: string }) {
  return (
    <ul id={id} className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
      {passwordRuleChecks(password).map((check) => (
        <li key={check.id} className={cn('flex items-center gap-1.5', check.met && 'text-green-700 dark:text-green-400')}>
          {check.met ? (
            <CheckIcon className="size-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <CircleIcon className="size-2 shrink-0 mx-[3px]" aria-hidden="true" />
          )}
          {check.label}
          <span className="sr-only">{check.met ? ' (cumprido)' : ' (falta)'}</span>
        </li>
      ))}
    </ul>
  )
}

/** "Senha": current, new and confirmation, with the sign-up rules. Saving signs the account out of other devices. */
export function PasswordForm() {
  const { changePassword } = useAuth()
  const { toast } = useToast()
  const [values, setValues] = useState<PasswordChangeInput>(EMPTY_INPUT)
  const [errors, setErrors] = useState<PasswordChangeErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  function change(field: PasswordFieldName, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    // An error stops being true once the person edits its field: it comes back, if still true, on the next submit.
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current))
    setFormError(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setSaving(true)
    const result = await changePassword(values)
    setSaving(false)
    if (result.ok) {
      setErrors({})
      setFormError(null)
      setValues(EMPTY_INPUT)
      toast('Senha trocada. Os outros aparelhos saíram da conta.')
      return
    }
    // Render the messages first, so a screen reader reads the error with the field that gets the focus.
    flushSync(() => {
      setErrors(result.errors)
      setFormError(result.message ?? null)
    })
    const firstInvalid = FIELD_ORDER.find((field) => result.errors[field])
    const field = firstInvalid && form.elements.namedItem(firstInvalid)
    if (field instanceof HTMLInputElement) field.focus()
  }

  function fieldProps(field: PasswordFieldName, describedBy: string) {
    return {
      value: values[field],
      onChange: (event: { target: { value: string } }) => change(field, event.target.value),
      name: field,
      'aria-invalid': Boolean(errors[field]),
      'aria-describedby': describedBy,
    }
  }

  return (
    <form noValidate onSubmit={(event) => void handleSubmit(event)} className="flex w-full flex-col gap-3 rounded-lg border bg-card p-4">
      <div className="flex flex-col gap-1">
        <h3 className="font-heading font-medium">Senha</h3>
        <p className="text-sm text-muted-foreground">
          Ao trocar, os outros aparelhos saem da conta. Este continua conectado.
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password-current">Senha atual</Label>
        <PasswordInput
          id="password-current"
          autoComplete="current-password"
          {...fieldProps('currentPassword', 'password-current-error')}
        />
        <FieldError id="password-current-error" message={errors.currentPassword} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password-new">Nova senha</Label>
        <PasswordInput
          id="password-new"
          autoComplete="new-password"
          {...fieldProps('newPassword', 'password-new-rules password-new-error')}
        />
        <PasswordRuleList id="password-new-rules" password={values.newPassword} />
        <FieldError id="password-new-error" message={errors.newPassword} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password-confirmation">Confirmar nova senha</Label>
        <PasswordInput
          id="password-confirmation"
          autoComplete="new-password"
          {...fieldProps('newPasswordConfirmation', 'password-confirmation-error')}
        />
        <FieldError id="password-confirmation-error" message={errors.newPasswordConfirmation} />
      </div>
      {formError && (
        <p role="alert" className="text-xs text-destructive">
          {formError}
        </p>
      )}
      <Button type="submit" variant="outline" className="self-start" disabled={saving}>
        {saving ? 'Trocando…' : 'Trocar senha'}
      </Button>
    </form>
  )
}

const DELETE_FIELD_ORDER: (keyof DeleteAccountInput)[] = ['email', 'password']

const EMPTY_DELETE_INPUT: DeleteAccountInput = { email: '', password: '' }

/**
 * "Excluir conta": the person types the account's e-mail and the password. The account is kept for 7 days, when
 * signing in offers to restore it; then the backend removes it with the tasks, the steps and the photo.
 */
export function DeleteAccountSection() {
  const { profile, deleteAccount } = useAuth()
  const { toast } = useToast()
  const [open, setOpen] = useState(false)
  const [values, setValues] = useState<DeleteAccountInput>(EMPTY_DELETE_INPUT)
  const [errors, setErrors] = useState<DeleteAccountErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  function change(field: keyof DeleteAccountInput, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current))
    setFormError(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setDeleting(true)
    const result = await deleteAccount(values)
    setDeleting(false)
    if (result.ok) {
      // The person is out now: the profile screen goes away and the homepage opens; the notice stays above it.
      toast('Conta excluída. Para recuperá-la, entre com seu e-mail e senha nos próximos 7 dias.')
      return
    }
    flushSync(() => {
      setErrors(result.errors)
      setFormError(result.message ?? null)
    })
    const firstInvalid = DELETE_FIELD_ORDER.find((field) => result.errors[field])
    const field = firstInvalid && form.elements.namedItem(firstInvalid)
    if (field instanceof HTMLInputElement) field.focus()
  }

  return (
    <section className="flex w-full flex-col gap-3 rounded-lg border bg-card p-4">
      <h3 className="font-heading font-medium">Excluir conta</h3>
      <p className="text-sm text-muted-foreground">
        Apaga a conta, as tarefas, os passos e a foto. Por 7 dias ainda dá para recuperar.
      </p>
      <Button
        variant="outline"
        className="self-start border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={() => {
          setOpen(true)
          setValues(EMPTY_DELETE_INPUT)
          setErrors({})
          setFormError(null)
        }}
      >
        Excluir conta…
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <form noValidate onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>Excluir a conta?</DialogTitle>
              <DialogDescription>
                A conta fica guardada por 7 dias. Nesse prazo, entre com seu e-mail e senha para recuperá-la. Depois, a
                conta, as tarefas, os passos e a foto são apagados de vez. Para confirmar, escreva seu e-mail e sua
                senha.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="delete-account-email">E-mail</Label>
              <Input
                id="delete-account-email"
                name="email"
                type="email"
                autoComplete="off"
                placeholder={profile?.email}
                value={values.email}
                onChange={(event) => change('email', event.target.value)}
                aria-invalid={Boolean(errors.email)}
                aria-describedby="delete-account-email-error"
              />
              <FieldError id="delete-account-email-error" message={errors.email} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="delete-account-password">Senha</Label>
              <PasswordInput
                id="delete-account-password"
                name="password"
                autoComplete="current-password"
                value={values.password}
                onChange={(event) => change('password', event.target.value)}
                aria-invalid={Boolean(errors.password)}
                aria-describedby="delete-account-password-error"
              />
              <FieldError id="delete-account-password-error" message={errors.password} />
            </div>
            {formError && (
              <p role="alert" className="text-xs text-destructive">
                {formError}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" variant="destructive" disabled={deleting}>
                {deleting ? 'Excluindo…' : 'Excluir conta'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  )
}
