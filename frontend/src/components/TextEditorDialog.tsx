import { useState, type KeyboardEvent } from 'react'
import { Loader2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { MAX_TEXT_LENGTH } from '@/models/stepAttachment'

interface TextEditorDialogProps {
  open: boolean
  /** The step the text is about (shown under the title). */
  stepText: string
  /** The text being changed; empty for a new one. */
  initialText?: string
  onSave: (text: string) => Promise<{ ok: true } | { ok: false; message: string }>
  onClose: () => void
}

/** Writes a new text for a step, or changes one. Ctrl+Enter saves. */
export function TextEditorDialog({ open, onClose, ...rest }: TextEditorDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      {/* Remounts each time it opens, so the draft starts from the saved text. */}
      {open && <TextEditor onClose={onClose} {...rest} />}
    </Dialog>
  )
}

function TextEditor({ stepText, initialText = '', onSave, onClose }: Omit<TextEditorDialogProps, 'open'>) {
  const [draft, setDraft] = useState(initialText)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const editing = initialText !== ''
  // Saved as written: spaces at the ends stay. A text of only spaces is not a text.
  const canSave = draft.trim() !== '' && draft !== initialText && !saving

  async function save() {
    if (!canSave) return
    setSaving(true)
    setError(null)
    const result = await onSave(draft)
    setSaving(false)
    if (result.ok) onClose()
    else setError(result.message)
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      void save()
    }
  }

  return (
    <DialogContent className="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>{editing ? 'Editar texto' : 'Novo texto'}</DialogTitle>
        <DialogDescription className="line-clamp-2">Passo: {stepText}</DialogDescription>
      </DialogHeader>
      <Textarea
        autoFocus
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value.slice(0, MAX_TEXT_LENGTH))
          setError(null)
        }}
        onKeyDown={handleKeyDown}
        placeholder="Como você fez, o que aprendeu, um link…"
        aria-label="Texto do passo"
        className="max-h-[50dvh] min-h-40 overflow-y-auto text-sm"
      />
      <div className="flex items-center gap-2 text-xs">
        {error && (
          <span role="alert" className="text-destructive">
            {error}
          </span>
        )}
        <span className="ml-auto text-muted-foreground tabular-nums">
          {draft.length.toLocaleString('pt-BR')}/{MAX_TEXT_LENGTH.toLocaleString('pt-BR')}
        </span>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button disabled={!canSave} onClick={() => void save()}>
          {saving && <Loader2Icon className="animate-spin" />}
          Salvar texto
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}
