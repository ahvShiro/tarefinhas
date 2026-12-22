// Addresses written in a step text become links. Only http:// and https:// count: anything else (javascript:, data:,
// a bare "site.com") stays plain text, so a text can never become a script or a link of another kind.

export type TextPiece = { kind: 'text'; value: string } | { kind: 'link'; value: string }

const ADDRESS = /https?:\/\/[^\s<>"'`]+/gi
// Punctuation that usually ends the sentence, not the address ("veja https://site.com.").
const TRAILING = /[.,;:!?]+$/

function count(text: string, char: string): number {
  return text.split(char).length - 1
}

/** Takes off what follows the address in the sentence: final punctuation and a closing bracket it did not open. */
function trimAddress(address: string): string {
  let result = address
  for (;;) {
    const before = result
    result = result.replace(TRAILING, '')
    for (const [open, close] of [['(', ')'], ['[', ']']] as const) {
      if (result.endsWith(close) && count(result, close) > count(result, open)) result = result.slice(0, -1)
    }
    if (result === before) return result
  }
}

/** The text in pieces, in order: plain text and links. Joined back, the pieces give the same text. */
export function textPieces(text: string): TextPiece[] {
  const pieces: TextPiece[] = []
  let last = 0
  for (const match of text.matchAll(ADDRESS)) {
    const start = match.index
    const address = trimAddress(match[0])
    // Only "https://" with nothing after it is not a link.
    if (address.replace(/^https?:\/\//i, '') === '') continue
    if (start > last) pieces.push({ kind: 'text', value: text.slice(last, start) })
    pieces.push({ kind: 'link', value: address })
    last = start + address.length
  }
  if (last < text.length) pieces.push({ kind: 'text', value: text.slice(last) })
  return pieces
}
