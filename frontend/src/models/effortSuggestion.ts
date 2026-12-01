import type { Effort } from './mainTask'
import { normalizeText } from './text'

/**
 * "Sugestão" in the "Nova tarefa" form (V2: the system suggests a quantitative increase of effort). Only amounts
 * are raised: a number followed by a known unit ("ler 10 páginas", "correr 2 km", "estudar 30 min"). A number
 * before the word ("capítulo 3"), a time ("13:23") or a date ("10/12") is left alone.
 */

/** How much more, by the effort of the task: an easy task grows faster, a hard one slower. */
export const RAISE_BY_EFFORT: Record<Effort, number> = {
  easy: 0.2,
  medium: 0.1,
  hard: 0.05,
}

type UnitKind = 'minutes' | 'decimal' | 'count'

/** Known units, normalized (no accents, lowercase), singular and plural. */
const UNITS: Record<string, UnitKind> = {}
function units(kind: UnitKind, words: string) {
  for (const word of words.split(' ')) UNITS[word] = kind
}
units('minutes', 'min mins minuto minutos')
units('decimal', 'h hr hrs hora horas km kms quilometro quilometros l litro litros kg quilo quilos')
units(
  'count',
  [
    'pagina paginas pag pags pg pgs folha folhas',
    'capitulo capitulos aula aulas licao licoes modulo modulos video videos episodio episodios',
    'questao questoes exercicio exercicios problema problemas atividade atividades',
    'repeticao repeticoes rep reps serie series vez vezes x volta voltas',
    'flexao flexoes abdominal abdominais agachamento agachamentos polichinelo polichinelos',
    'palavra palavras linha linhas paragrafo paragrafos frase frases verso versos',
    'card cards flashcard flashcards carta cartas termo termos item itens',
    'copo copos m metro metros ml passo passos musica musicas',
    'desenho desenhos esboco esbocos foto fotos post posts artigo artigos',
  ].join(' '),
)

/** One amount found in a step: where it is in the text and what it says. */
export interface Quantity {
  start: number
  end: number
  value: number
  /** The unit as written. */
  unit: string
  kind: UnitKind
  /** The number used a comma ("2,5"). */
  comma: boolean
  /** The number grouped thousands with a dot ("1.000"). */
  grouped: boolean
}

// A number (with an optional decimal part), optional spaces and a word right after it.
const AMOUNT = /(\d+(?:[.,]\d+)?)(\s*)([A-Za-zÀ-ÿ]+)/g

/** The amounts of a step, left to right. */
export function findQuantities(text: string): Quantity[] {
  const found: Quantity[] = []
  for (const match of text.matchAll(AMOUNT)) {
    const start = match.index
    const before = text[start - 1] ?? ''
    // Part of a word ("mp3"), a time ("13:23"), a date ("10/12") or another number ("1.000").
    if (/[A-Za-zÀ-ÿ0-9:/.,]/.test(before)) continue
    const [, number, , unit] = match
    const kind = UNITS[normalizeText(unit)]
    if (!kind) continue
    // "13h30" is a time, not an amount of hours.
    if (kind === 'decimal' && /^\d/.test(text.slice(start + match[0].length))) continue
    // "1.000 palavras": a dot before exactly 3 digits groups thousands.
    const thousands = /^\d{1,3}\.\d{3}$/.test(number)
    found.push({
      start,
      end: start + number.length,
      value: thousands ? Number(number.replace('.', '')) : Number(number.replace(',', '.')),
      unit,
      kind,
      comma: number.includes(','),
      grouped: thousands,
    })
  }
  return found
}

function stepOf(quantity: Quantity): number {
  if (quantity.kind === 'minutes') return quantity.value >= 15 ? 5 : 1
  if (quantity.kind === 'decimal') return quantity.value < 10 ? 0.5 : 1
  if (quantity.value >= 200) return 10
  if (quantity.value >= 50) return 5
  return 1
}

/** The next amount: a bit more by the effort, rounded up to a natural step, and always at least one step more. */
export function raisedValue(quantity: Quantity, effort: Effort): number {
  const step = stepOf(quantity)
  const wanted = quantity.value * (1 + RAISE_BY_EFFORT[effort])
  const rounded = Math.ceil(wanted / step - 1e-9) * step
  return Math.max(rounded, quantity.value + step)
}

function formatValue(value: number, comma: boolean, grouped: boolean): string {
  if (grouped && Number.isInteger(value)) return value.toLocaleString('pt-BR')
  const text = String(Math.round(value * 100) / 100)
  return comma || text.includes('.') ? text.replace('.', ',') : text
}

/** Plural of a unit word, for "1 página" that becomes "2 páginas". Short units ("km", "min", "x") stay. */
function pluralOf(unit: string): string {
  if (unit.length <= 3 || /s$/i.test(unit)) return unit
  if (/ão$/i.test(unit)) return unit.replace(/ão$/i, 'ões')
  if (/ao$/i.test(unit)) return unit.replace(/ao$/i, 'oes')
  if (/z$/i.test(unit)) return `${unit}es`
  if (/l$/i.test(unit)) return unit.replace(/l$/i, 'is')
  return `${unit}s`
}

/** Where a raised number sits in the new text, to show it in another color. */
export interface RaisedRange {
  start: number
  end: number
}

export interface RaisedStep {
  text: string
  ranges: RaisedRange[]
}

/** The step with every amount raised. Null when it has no amount. */
export function raiseStep(text: string, effort: Effort): RaisedStep | null {
  const quantities = findQuantities(text)
  if (quantities.length === 0) return null
  let result = ''
  let cursor = 0
  const ranges: RaisedRange[] = []
  for (const quantity of quantities) {
    const value = raisedValue(quantity, effort)
    const number = formatValue(value, quantity.comma, quantity.grouped)
    result += text.slice(cursor, quantity.start)
    ranges.push({ start: result.length, end: result.length + number.length })
    result += number
    cursor = quantity.end
    // "1 página" → "2 páginas".
    if (quantity.value === 1 && value > 1) {
      const unitStart = text.indexOf(quantity.unit, cursor)
      result += text.slice(cursor, unitStart) + pluralOf(quantity.unit)
      cursor = unitStart + quantity.unit.length
    }
  }
  return { text: result + text.slice(cursor), ranges }
}

/** True when some step has an amount the suggestion can raise. */
export function canSuggest(steps: string[]): boolean {
  return steps.some((step) => findQuantities(step).length > 0)
}

export function raiseLabel(effort: Effort): string {
  return `+${Math.round(RAISE_BY_EFFORT[effort] * 100)}%`
}
