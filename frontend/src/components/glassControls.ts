// Controls of the homepage glass, shared by the two tabs of the admin: the homepage bubbles and the balloons of the
// app in the "Igual à página inicial" style. Same labels and hints in both.
import type { GlassLook } from '@/models/bubbleTheme'

export interface GlassControl {
  key: keyof GlassLook
  label: string
  hint?: string
}

export const GLASS_CONTROLS: GlassControl[] = [
  {
    key: 'density',
    label: 'Densidade da cor',
    hint: 'Mais alto: cor mais funda e o que aparece atrás fica mais tingido.',
  },
  {
    key: 'opacity',
    label: 'Opacidade no centro',
    hint: '0 deixa ver tudo através do vidro. 1 esconde o que está atrás.',
  },
  {
    key: 'edgeOpacity',
    label: 'Opacidade na borda',
    hint: 'Mais baixo: a borda fica fina e clara. Mais alto: borda firme.',
  },
  {
    key: 'innerGlow',
    label: 'Brilho interno',
    hint: 'Luz que atravessa o vidro e acende o lado oposto, como lâmpada de lava.',
  },
  { key: 'saturation', label: 'Saturação', hint: '1 mantém as cores como escolhidas.' },
]

export const REFLECTION_CONTROLS: GlassControl[] = [
  { key: 'rimShine', label: 'Borda brilhante' },
  { key: 'softHighlight', label: 'Brilho largo' },
  {
    key: 'sharpness',
    label: 'Nitidez do brilho largo',
    hint: '0 é acetinado. 1 tem contorno definido, de vidro molhado.',
  },
  { key: 'glint', label: 'Ponto de brilho' },
  { key: 'rimLight', label: 'Luz colorida na borda' },
]
