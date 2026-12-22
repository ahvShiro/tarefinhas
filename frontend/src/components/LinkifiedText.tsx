import { textPieces } from '@/models/textLinks'

/**
 * A step text with its http(s) addresses as links that open in a new tab. The rest stays plain text (React escapes
 * it). Put it inside an element with `whitespace-pre-wrap` to keep the line breaks.
 */
export function LinkifiedText({ text }: { text: string }) {
  return textPieces(text).map((piece, index) =>
    piece.kind === 'link' ? (
      <a
        // The pieces never change order for the same text: the index is stable here.
        key={index}
        href={piece.value}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all text-primary underline underline-offset-2 hover:opacity-80"
      >
        {piece.value}
      </a>
    ) : (
      piece.value
    ),
  )
}
