// MainTask colors. The backend picks the color of a new MainTask (`ColorPalette`): keep both lists the same.
export const PALETTE = [
  '#ef4444',
  '#f97316',
  '#f59e0b',
  '#eab308',
  '#84cc16',
  '#22c55e',
  '#10b981',
  '#14b8a6',
  '#06b6d4',
  '#0ea5e9',
  '#3b82f6',
  '#6366f1',
  '#8b5cf6',
  '#a855f7',
  '#d946ef',
  '#ec4899',
] as const

/**
 * A color for a new MainTask: drawn among the colors no task uses yet; only when all are used, among all of them.
 * The app sends it when it creates the task (the backend keeps it if it is in the palette), so the draft in the bank
 * already has the color the task will have.
 */
export function pickFreeColor(usedColors: string[], random: () => number = Math.random): string {
  const used = new Set(usedColors.map((color) => color.toLowerCase()))
  const free = PALETTE.filter((color) => !used.has(color))
  const pool = free.length > 0 ? free : [...PALETTE]
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))]
}

export function isPaletteColor(color: string | undefined): color is string {
  return color !== undefined && (PALETTE as readonly string[]).includes(color.toLowerCase())
}

/** Any color as `#rrggbb`: the palette ones or one the person picked ("Personalizada"). */
export function isHexColor(color: string | undefined): color is string {
  return color !== undefined && /^#[0-9a-fA-F]{6}$/.test(color)
}
