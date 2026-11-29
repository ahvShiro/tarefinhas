// Theme of the balloons of the app (the steps and tasks in the bank and in "Em foco"): style, shape, color, light,
// the glow around them, motion, text, grain and performance. The admin page (/admin, "Balões do sistema",
// development only) edits it and saves it as the project default in src/config/balloon-theme.json.
// This file uses no browser API and no Node API, and imports nothing: the dev server validates a theme with it too.

export const BALLOON_THEME_VERSION = 1

/** Limits of a number setting (the same shape as in bubbleTheme.ts). The admin sliders and the validation use them. */
export interface NumberRange {
  min: number
  max: number
  step: number
}

/** `soft`: the balloon look of the app. `homepage`: the same glass as the homepage bubbles. */
export type BalloonLook = 'soft' | 'homepage'
export const BALLOON_LOOKS: BalloonLook[] = ['soft', 'homepage']

export interface BalloonStyle {
  look: BalloonLook
}

export interface BalloonShape {
  /** 1 is a capsule (flat top and bottom, round ends); 0 is the oval of `round`. */
  capsule: number
  /** The oval when it is not a capsule: 2 is an ellipse, higher is squarer. */
  round: number
  /** Uneven outline, like a drop of wax. 0 is clean. */
  irregular: number
  /** How thick the balloon looks (the 3D depth). Lower is flatter. */
  thickness: number
  stepWidth: number
  stepHeight: number
  taskWidth: number
  taskHeight: number
  /** Corners of a step in a slot of "Em foco": lower is rounder, higher is closer to a rectangle. */
  dockedRound: number
}

export interface BalloonColor {
  /** Color strength. 1 keeps the task color as it is. */
  saturation: number
  /** Deeper tone toward the lower rim: the depth of the balloon. */
  depth: number
  /** Light inside, on the far side from the light, as in a lava lamp. */
  innerGlow: number
  /** The lighter neighbor tone that flows low on one side. */
  lightTone: number
  /** Speed of the tones that flow inside. 1 is the speed of the homepage bubbles. */
  flow: number
}

export interface BalloonLight {
  /** Broad highlight at the upper left. */
  highlight: number
  /** How defined the broad highlight is: 0 soft, 1 small and sharp. */
  sharpness: number
  /** Small bright point, like on the homepage. */
  glint: number
  /** Light rim along the edge (the outline). */
  rim: number
  /** How wide the light rim is. */
  rimWidth: number
}

export interface BalloonGlow {
  /** Light around the balloon. 0 is off. */
  strength: number
  /** How far the light reaches, in pixels. */
  size: number
  /** Color of the light: 0 is white, 1 is the task color. */
  tint: number
}

export interface BalloonMotion {
  /** Breathing: how much the balloon grows and shrinks. 0 is still. */
  breath: number
  /** Seconds of one breath. */
  breathSeconds: number
  /** Small waves on the surface. 0 is a firm balloon. */
  ripple: number
  /** How different the speed of the color flow is from one balloon to another. 0: all at the same speed. */
  flowVariety: number
}

export interface BalloonText {
  /** Color of the text (`#rrggbb`). */
  color: string
  stepSize: number
  taskSize: number
  weight: number
  /** Soft shadow that keeps the text readable. 0 is off. */
  shadow: number
  /** A soft dark veil just behind the text (0 to 1). 0 is off. */
  veil: number
}

/** How the 3 tones of a balloon are made from its task color. Both styles use them. */
export interface BalloonTones {
  hueShift: number
  lightHue: number
  lightLift: number
  deepHue: number
  deepDrop: number
  brightness: number
  pastel: number
}

export interface BalloonTexture {
  /** Fine grain over the balloon. 0 is smooth. */
  grain: number
}

export interface BalloonPerformance {
  /** How many times a second a balloon at rest is drawn again (its colors and waves move). Lower is lighter. */
  idleFps: number
  /** Most pixels drawn per pixel of the screen. Lower is lighter and a little softer. */
  resolution: number
}

/**
 * The glass of the "Igual à página inicial" style: the same settings as the homepage bubbles admin, with values of
 * their own for the balloons (they start as the homepage ones).
 */
export interface BalloonHomeGlass {
  density: number
  opacity: number
  edgeOpacity: number
  innerGlow: number
  saturation: number
  rimShine: number
  softHighlight: number
  sharpness: number
  glint: number
  rimLight: number
  /** Waves on the surface, as the homepage "Ondulação" (1 is the standard). */
  ripple: number
  /** Speed of the tones, as the homepage "Fluxo das cores" (1 is the standard). */
  colorFlow: number
  /** How much the broad highlight takes the color of the beam of light. */
  beamStrength: number
  /** Color of the beam of light (`#rrggbb`). */
  beamColor: string
  /** Lightness of the middle of the balloon (1 is as the homepage). The rim stays. */
  centerBrightness: number
  /** Width of the rim shine: 1 fades in as on the homepage, 0 is a thin line at the rim. */
  rimWidth: number
  /** Color of the rim shine: 0 white, 1 the color of the task. */
  rimTint: number
  /** Where the light comes from, in degrees clockwise from the upper left. */
  lightAngle: number
}

export type BalloonHomeGlassNumbers = Omit<BalloonHomeGlass, 'beamColor'>

export interface BalloonTheme {
  version: typeof BALLOON_THEME_VERSION
  style: BalloonStyle
  homeGlass: BalloonHomeGlass
  tones: BalloonTones
  shape: BalloonShape
  color: BalloonColor
  light: BalloonLight
  glow: BalloonGlow
  motion: BalloonMotion
  text: BalloonText
  texture: BalloonTexture
  performance: BalloonPerformance
}

// The same limits as the homepage bubbles admin (GLASS_RANGES, MOTION_RANGES, BACKDROP_RANGES in bubbleTheme.ts).
export const BALLOON_HOME_GLASS_RANGES: Record<keyof BalloonHomeGlassNumbers, NumberRange> = {
  density: { min: 0, max: 4, step: 0.05 },
  opacity: { min: 0, max: 1, step: 0.01 },
  edgeOpacity: { min: 0, max: 1, step: 0.01 },
  innerGlow: { min: 0, max: 1.5, step: 0.01 },
  saturation: { min: 0.5, max: 2, step: 0.01 },
  rimShine: { min: 0, max: 1.5, step: 0.01 },
  softHighlight: { min: 0, max: 1.5, step: 0.01 },
  sharpness: { min: 0, max: 1, step: 0.01 },
  glint: { min: 0, max: 1.5, step: 0.01 },
  rimLight: { min: 0, max: 1.5, step: 0.01 },
  ripple: { min: 0, max: 2.5, step: 0.05 },
  colorFlow: { min: 0, max: 4, step: 0.05 },
  beamStrength: { min: 0, max: 1.5, step: 0.01 },
  centerBrightness: { min: 0.3, max: 1.6, step: 0.01 },
  rimWidth: { min: 0, max: 1, step: 0.01 },
  rimTint: { min: 0, max: 1, step: 0.01 },
  lightAngle: { min: -180, max: 180, step: 5 },
}

export const BALLOON_SHAPE_RANGES: Record<keyof BalloonShape, NumberRange> = {
  capsule: { min: 0, max: 1, step: 0.05 },
  round: { min: 2, max: 8, step: 0.1 },
  irregular: { min: 0, max: 1, step: 0.05 },
  thickness: { min: 0.3, max: 1.5, step: 0.05 },
  stepWidth: { min: 140, max: 300, step: 4 },
  stepHeight: { min: 48, max: 160, step: 4 },
  taskWidth: { min: 160, max: 360, step: 4 },
  taskHeight: { min: 56, max: 200, step: 4 },
  dockedRound: { min: 3, max: 60, step: 1 },
}

export const BALLOON_COLOR_RANGES: Record<keyof BalloonColor, NumberRange> = {
  saturation: { min: 0.5, max: 2, step: 0.05 },
  depth: { min: 0, max: 1, step: 0.05 },
  innerGlow: { min: 0, max: 1, step: 0.05 },
  lightTone: { min: 0, max: 1, step: 0.05 },
  flow: { min: 0, max: 2, step: 0.05 },
}

export const BALLOON_LIGHT_RANGES: Record<keyof BalloonLight, NumberRange> = {
  highlight: { min: 0, max: 1, step: 0.05 },
  sharpness: { min: 0, max: 1, step: 0.05 },
  glint: { min: 0, max: 1, step: 0.05 },
  rim: { min: 0, max: 1, step: 0.05 },
  rimWidth: { min: 0.05, max: 0.5, step: 0.01 },
}

export const BALLOON_GLOW_RANGES: Record<keyof BalloonGlow, NumberRange> = {
  strength: { min: 0, max: 1, step: 0.05 },
  size: { min: 0, max: 40, step: 1 },
  tint: { min: 0, max: 1, step: 0.05 },
}

export const BALLOON_MOTION_RANGES: Record<keyof BalloonMotion, NumberRange> = {
  breath: { min: 0, max: 0.08, step: 0.005 },
  breathSeconds: { min: 2, max: 12, step: 0.5 },
  ripple: { min: 0, max: 0.4, step: 0.01 },
  flowVariety: { min: 0, max: 1, step: 0.01 },
}

export const BALLOON_TONES_RANGES: Record<keyof BalloonTones, NumberRange> = {
  hueShift: { min: -180, max: 180, step: 1 },
  lightHue: { min: -90, max: 90, step: 1 },
  lightLift: { min: 0, max: 0.5, step: 0.01 },
  deepHue: { min: -90, max: 90, step: 1 },
  deepDrop: { min: 0, max: 0.5, step: 0.01 },
  brightness: { min: -0.3, max: 0.3, step: 0.01 },
  pastel: { min: 0, max: 0.8, step: 0.01 },
}

export const BALLOON_TEXT_RANGES: Record<keyof Omit<BalloonText, 'color'>, NumberRange> = {
  stepSize: { min: 10, max: 20, step: 0.5 },
  taskSize: { min: 11, max: 24, step: 0.5 },
  weight: { min: 400, max: 800, step: 100 },
  shadow: { min: 0, max: 1.5, step: 0.05 },
  veil: { min: 0, max: 1, step: 0.01 },
}

export const BALLOON_TEXTURE_RANGES: Record<keyof BalloonTexture, NumberRange> = {
  grain: { min: 0, max: 0.1, step: 0.005 },
}

export const BALLOON_PERFORMANCE_RANGES: Record<keyof BalloonPerformance, NumberRange> = {
  idleFps: { min: 2, max: 30, step: 1 },
  resolution: { min: 0.75, max: 2, step: 0.05 },
}

/** Used when the saved file is missing or broken, and for what an older file does not have. */
export const FALLBACK_BALLOON_THEME: BalloonTheme = {
  version: BALLOON_THEME_VERSION,
  style: { look: 'soft' },
  homeGlass: {
    density: 3,
    opacity: 0.84,
    edgeOpacity: 1,
    innerGlow: 1.5,
    saturation: 1.47,
    rimShine: 1.5,
    softHighlight: 0.34,
    sharpness: 0.4,
    glint: 1.5,
    rimLight: 0.55,
    ripple: 1.7,
    colorFlow: 4,
    beamStrength: 1.5,
    beamColor: '#ff7b00',
    centerBrightness: 1,
    rimWidth: 1,
    rimTint: 0,
    lightAngle: 0,
  },
  tones: { hueShift: 0, lightHue: 35, lightLift: 0.12, deepHue: -15, deepDrop: 0.14, brightness: 0, pastel: 0 },
  shape: {
    capsule: 1,
    round: 2.4,
    irregular: 0,
    thickness: 1,
    stepWidth: 208,
    stepHeight: 80,
    taskWidth: 240,
    taskHeight: 96,
    dockedRound: 60,
  },
  color: { saturation: 1.3, depth: 0.55, innerGlow: 0.5, lightTone: 0.75, flow: 0.5 },
  light: { highlight: 0.4, sharpness: 0.3, glint: 0.35, rim: 0.9, rimWidth: 0.22 },
  glow: { strength: 0.7, size: 14, tint: 0 },
  motion: { breath: 0.025, breathSeconds: 4, ripple: 0.05, flowVariety: 0.6 },
  text: { color: '#ffffff', stepSize: 14, taskSize: 15, weight: 600, shadow: 1, veil: 0 },
  texture: { grain: 0.035 },
  performance: { idleFps: 12, resolution: 1.25 },
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function numberIn(value: unknown, range: NumberRange, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(range.max, Math.max(range.min, value))
}

function rangedRecord<Key extends string>(
  value: unknown,
  ranges: Record<Key, NumberRange>,
  fallback: Record<Key, number>,
): Record<Key, number> {
  const source = isRecord(value) ? value : {}
  const result = { ...fallback }
  for (const key of Object.keys(ranges) as Key[]) {
    result[key] = numberIn(source[key], ranges[key], fallback[key])
  }
  return result
}

/** A theme with every value valid; what is missing comes from the fallback. Null if it is not a theme. */
export function validateBalloonTheme(input: unknown): BalloonTheme | null {
  if (!isRecord(input)) return null
  const fallback = FALLBACK_BALLOON_THEME
  const style = isRecord(input.style) ? input.style : {}
  const look = BALLOON_LOOKS.includes(style.look as BalloonLook) ? (style.look as BalloonLook) : fallback.style.look
  const homeGlass = isRecord(input.homeGlass) ? input.homeGlass : {}
  const beamColor =
    typeof homeGlass.beamColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(homeGlass.beamColor)
      ? homeGlass.beamColor.toLowerCase()
      : fallback.homeGlass.beamColor
  const { beamColor: fallbackBeam, ...fallbackHomeNumbers } = fallback.homeGlass
  void fallbackBeam
  const text = isRecord(input.text) ? input.text : {}
  const textColor =
    typeof text.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(text.color) ? text.color.toLowerCase() : fallback.text.color
  const { color: fallbackTextColor, ...fallbackTextNumbers } = fallback.text
  void fallbackTextColor
  return {
    version: BALLOON_THEME_VERSION,
    style: { look },
    homeGlass: { ...rangedRecord(homeGlass, BALLOON_HOME_GLASS_RANGES, fallbackHomeNumbers), beamColor },
    shape: rangedRecord(input.shape, BALLOON_SHAPE_RANGES, fallback.shape),
    color: rangedRecord(input.color, BALLOON_COLOR_RANGES, fallback.color),
    light: rangedRecord(input.light, BALLOON_LIGHT_RANGES, fallback.light),
    glow: rangedRecord(input.glow, BALLOON_GLOW_RANGES, fallback.glow),
    motion: rangedRecord(input.motion, BALLOON_MOTION_RANGES, fallback.motion),
    tones: rangedRecord(input.tones, BALLOON_TONES_RANGES, fallback.tones),
    text: { ...rangedRecord(text, BALLOON_TEXT_RANGES, fallbackTextNumbers), color: textColor },
    texture: rangedRecord(input.texture, BALLOON_TEXTURE_RANGES, fallback.texture),
    performance: rangedRecord(input.performance, BALLOON_PERFORMANCE_RANGES, fallback.performance),
  }
}
