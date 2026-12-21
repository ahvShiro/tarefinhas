import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { DropdownMenu, Popover } from 'radix-ui'
import { CameraIcon, CatIcon, CheckIcon, ImageUpIcon, PaletteIcon, PencilIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/controllers/useAuth'
import { usePreferences } from '@/controllers/usePreferences'
import { useToast } from '@/controllers/useToast'
import { cn } from '@/lib/utils'
import { PALETTE } from '@/models/colors'
import { ACCEPTED_PHOTO_TYPES } from '@/models/profile'
import { ProfilePhotoImage } from './ProfilePhotoImage'

const MENU_ITEM =
  'flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground [&_svg]:size-4'

/**
 * The top of the "Conta" tab: a cover across the width in the person's color, the photo large in the middle over it
 * (the camera changes it or goes back to the cat), the name (the pencil edits it right there) and the e-mail.
 */
export function ProfileHero() {
  const { profile } = useAuth()
  const { preferences } = usePreferences()
  if (!profile) return null
  const cover = preferences.coverColor

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <div
        className="relative h-28 lg:h-36"
        style={{
          background: cover
            ? `linear-gradient(135deg, ${cover}, color-mix(in srgb, ${cover} 55%, white))`
            : 'linear-gradient(135deg, var(--brand), color-mix(in srgb, var(--brand) 55%, white))',
        }}
      >
        <CoverColorPicker />
      </div>
      <div className="flex flex-col items-center gap-2 px-4 pb-5 text-center">
        <ProfilePhoto />
        <NameEditor />
        <p className="-mt-1 text-sm break-all text-muted-foreground">{profile.email}</p>
      </div>
    </div>
  )
}

/** The palette button on the cover: the colors of the tasks, or "Padrão" (the app's own color). */
function CoverColorPicker() {
  const { preferences, update } = usePreferences()
  const { toast } = useToast()
  const [open, setOpen] = useState(false)

  function choose(color: string | null) {
    setOpen(false)
    // Saved in the account. The cover changes at once; a refusal puts the old color back and says why.
    void update({ coverColor: color }).then((result) => {
      if (!result.ok) toast(result.message, 'error')
    })
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label="Mudar a cor da capa"
          title="Mudar a cor da capa"
          className="absolute top-2 right-2 grid size-8 place-content-center rounded-full bg-black/25 text-white outline-none hover:bg-black/40 focus-visible:ring-2 focus-visible:ring-white [&_svg]:size-4"
        >
          <PaletteIcon />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          className="z-50 flex w-60 flex-col gap-2 rounded-lg bg-popover p-3 text-popover-foreground shadow-md ring-1 ring-foreground/10"
        >
          <p className="text-xs font-medium text-muted-foreground">Cor da capa</p>
          <div className="grid grid-cols-8 gap-1.5" role="radiogroup" aria-label="Cor da capa">
            {PALETTE.map((color) => (
              <button
                key={color}
                type="button"
                role="radio"
                aria-checked={preferences.coverColor === color}
                aria-label={`Cor ${color}`}
                onClick={() => choose(color)}
                className={cn(
                  'grid size-6 place-content-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 [&_svg]:size-3.5',
                  preferences.coverColor === color && 'ring-2 ring-foreground ring-offset-1',
                )}
                style={{ backgroundColor: color }}
              >
                {preferences.coverColor === color && <CheckIcon className="text-white" />}
              </button>
            ))}
          </div>
          <Button variant="ghost" size="sm" className="self-start" onClick={() => choose(null)} disabled={preferences.coverColor === null}>
            Usar a cor padrão
          </Button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

/** The photo, large, over the cover. The camera opens "Trocar foto…" and, with a photo of the person, "Usar o gatinho". */
function ProfilePhoto() {
  const { profile, uploadProfilePhoto, removeProfilePhoto } = useAuth()
  const { toast } = useToast()
  const fileInput = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<string | null>(null)
  // What is being sent to the API, shown under the photo; null when idle.
  const [busy, setBusy] = useState<string | null>(null)
  if (!profile) return null

  async function run(label: string, action: () => Promise<{ ok: true } | { ok: false; message: string }>, done: string) {
    setMessage(null)
    setBusy(label)
    const result = await action()
    setBusy(null)
    if (result.ok) toast(done)
    else setMessage(result.message)
  }

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // Clear the field, so choosing the same file again still fires the event.
    event.target.value = ''
    if (file) void run('Enviando a foto…', () => uploadProfilePhoto(file), 'Foto trocada.')
  }

  return (
    <div className="-mt-16 flex flex-col items-center gap-1 lg:-mt-20">
      <div className="relative w-fit">
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          disabled={busy !== null}
          aria-busy={busy !== null}
          className="block rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-wait"
          title="Trocar foto"
        >
          <ProfilePhotoImage
            photo={profile.photo}
            alt={`Foto de ${profile.name}. Trocar foto`}
            className={cn(
              'size-32 rounded-full bg-card object-cover ring-4 ring-card transition-opacity lg:size-40',
              busy !== null && 'opacity-60',
            )}
          />
        </button>
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPTED_PHOTO_TYPES.join(',')}
          className="sr-only"
          tabIndex={-1}
          aria-label="Escolher uma foto"
          onChange={handleFile}
        />
        <DropdownMenu.Root>
          <DropdownMenu.Trigger
            disabled={busy !== null}
            aria-label="Opções da foto"
            title="Opções da foto"
            className="absolute right-1 bottom-1 grid size-10 place-content-center rounded-full border-2 border-card bg-primary text-primary-foreground shadow outline-none hover:opacity-90 focus-visible:ring-3 focus-visible:ring-ring/50 [&_svg]:size-4"
          >
            <CameraIcon />
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="start"
              sideOffset={4}
              className="z-50 min-w-44 rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10"
            >
              <DropdownMenu.Item className={MENU_ITEM} onSelect={() => fileInput.current?.click()}>
                <ImageUpIcon />
                Trocar foto…
              </DropdownMenu.Item>
              {profile.photo && (
                <DropdownMenu.Item
                  className={MENU_ITEM}
                  onSelect={() => void run('Voltando ao gatinho…', removeProfilePhoto, 'Foto tirada. Voltou o gatinho.')}
                >
                  <CatIcon />
                  Usar o gatinho
                </DropdownMenu.Item>
              )}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
      {busy && (
        <p role="status" className="text-xs text-muted-foreground">
          {busy}
        </p>
      )}
      {message && (
        <p role="alert" className="text-xs text-destructive">
          {message}
        </p>
      )}
    </div>
  )
}

/** The name, with a pencil: it becomes a field right there; Enter saves, Esc cancels. */
function NameEditor() {
  const { profile, updateName } = useAuth()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const { toast } = useToast()
  if (!profile) return null

  function start() {
    setDraft(profile?.name ?? '')
    setError(null)
    setEditing(true)
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    const result = await updateName(draft)
    setSaving(false)
    if (result.ok) {
      setEditing(false)
      toast('Nome salvo.')
    } else setError(result.message)
  }

  if (!editing) {
    return (
      <div className="flex items-start justify-center gap-1 pl-8">
        <h1 className="min-w-0 font-heading text-2xl font-semibold break-words lg:text-3xl">{profile.name}</h1>
        <Button variant="ghost" size="icon-sm" onClick={start} aria-label="Editar o nome" title="Editar o nome">
          <PencilIcon />
        </Button>
      </div>
    )
  }

  return (
    <form noValidate onSubmit={(event) => void save(event)} className="flex w-full max-w-sm flex-col gap-1">
      <div className="flex items-center gap-1">
        <Input
          autoFocus
          autoComplete="name"
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value)
            setError(null)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setEditing(false)
          }}
          aria-label="Seu nome"
          aria-invalid={error !== null}
          className="h-8"
        />
        <Button type="submit" size="icon-sm" disabled={saving} aria-label="Salvar o nome" title="Salvar (Enter)">
          <CheckIcon />
        </Button>
        <Button type="button" variant="ghost" size="icon-sm" onClick={() => setEditing(false)} aria-label="Cancelar" title="Cancelar (Esc)">
          <XIcon />
        </Button>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </form>
  )
}
