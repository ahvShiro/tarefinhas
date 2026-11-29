// The 3 tones that flow inside the glass of a bubble of the app, made from the color of its task. The homepage
// bubbles have tones picked by hand (light: a lighter neighbor hue; deep: a darker one); this follows the same idea.

export interface GlassTones {
  color: string
  light: string
  deep: string
}

function hexToHsl(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1, 7), 16)
  const r = ((value >> 16) & 255) / 255
  const g = ((value >> 8) & 255) / 255
  const b = (value & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1))
  const m = l - c / 2
  const [r, g, b] =
    hue < 60 ? [c, x, 0] : hue < 120 ? [x, c, 0] : hue < 180 ? [0, c, x] : hue < 240 ? [0, x, c] : hue < 300 ? [x, 0, c] : [c, 0, x]
  const part = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0')
  return `#${part(r)}${part(g)}${part(b)}`
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** How the 3 tones are made from the task color (the "Tons" of the balloon theme). */
export interface ToneRecipe {
  /** Turns every tone around the color wheel, in degrees. */
  hueShift: number
  /** Hue of the light tone, in degrees from the color. */
  lightHue: number
  /** How much lighter the light tone is (0 to 1). */
  lightLift: number
  /** Hue of the deep tone, in degrees from the color. */
  deepHue: number
  /** How much darker the deep tone is (0 to 1). */
  deepDrop: number
  /** Lightness added to all tones (-1 to 1). */
  brightness: number
  /** Mix with white: 0 is the color, 1 is white. */
  pastel: number
}

/** The recipe of the homepage-like tones (a lighter neighbor hue, a darker one). */
export const DEFAULT_TONE_RECIPE: ToneRecipe = {
  hueShift: 0,
  lightHue: 35,
  lightLift: 0.12,
  deepHue: -15,
  deepDrop: 0.14,
  brightness: 0,
  pastel: 0,
}

/** Tones of a bubble from a task color (`#rrggbb`). Gray stays gray. */
export function glassTonesOf(color: string, recipe: ToneRecipe = DEFAULT_TONE_RECIPE): GlassTones {
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return { color: '#6366f1', light: '#a5b4fc', deep: '#4338ca' }
  const [h, s, l] = hexToHsl(color)
  const tone = (hue: number, lightness: number) => {
    const lit = clamp(lightness + recipe.brightness, 0.04, 0.96)
    return hslToHex(h + recipe.hueShift + hue, clamp(s * 1.05 * (1 - recipe.pastel), 0, 1), lit + (1 - lit) * recipe.pastel)
  }
  return {
    color: recipe.hueShift === 0 && recipe.brightness === 0 && recipe.pastel === 0 ? color.toLowerCase() : tone(0, l),
    light: tone(recipe.lightHue, clamp(l + recipe.lightLift, 0, 0.9)),
    deep: tone(recipe.deepHue, clamp(l - recipe.deepDrop, 0.08, 1)),
  }
}

/** A number from 0 to 10 from an id: each bubble breathes a little differently, always the same way. */
export function seedOf(id: string): number {
  let hash = 0
  for (let index = 0; index < id.length; index += 1) hash = (hash * 31 + id.charCodeAt(index)) | 0
  return (Math.abs(hash) % 1000) / 100
}

/** The light around a balloon: white (tint 0) to the task color (tint 1), as `r g b` for CSS. */
export function glowRgbOf(color: string, tint: number): string {
  const value = /^#[0-9a-fA-F]{6}$/.test(color) ? Number.parseInt(color.slice(1), 16) : 0xffffff
  const channel = (shift: number) => Math.round(255 + (((value >> shift) & 255) - 255) * clamp(tint, 0, 1))
  return `${channel(16)} ${channel(8)} ${channel(0)}`
}
