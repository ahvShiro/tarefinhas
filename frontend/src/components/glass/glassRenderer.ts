// Draws the balloons of the app (bank and "Em foco"). One WebGL renderer, off the page, draws each balloon in turn
// and copies it to the small 2D canvas behind the card. 2D canvases have no limit like WebGL ones, and each card
// keeps its place in the page (React Flow zoom, scroll, drag).
//
// Everything follows the balloon theme (admin, "Balões do sistema"), read every frame: the style (`soft`, one draw
// with SOFT_FRAGMENT; or `homepage`, the homepage glass in 3 draws: it multiplies what is behind it, adds its body
// and reflections, and marks its outline), the shape (`APP_GLASS_VERTEX`) and how often a balloon at rest is drawn.
// Behind a card is the page, which WebGL cannot read, so each balloon is drawn over the color of the surface under it.
import {
  Color,
  CustomBlending,
  Mesh,
  NoBlending,
  OneFactor,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SrcColorFactor,
  Vector2,
  Vector3,
  WebGLRenderer,
  ZeroFactor,
} from 'three'
import { getBalloonTheme } from '@/controllers/balloonThemeStore'
import type { BalloonTheme } from '@/models/balloonTheme'
import { DEFAULT_BUBBLE_THEME } from '@/models/defaultBubbleTheme'
import { APP_GLASS_VERTEX, GLASS_FRAGMENT, MASK_FRAGMENT, SOFT_FRAGMENT } from './glassShaders'

/** Shape changes of one frame: the drip (`stretch` toward `dirX`/`dirY`) and the squash of the wobble. */
export interface BubbleShapeFrame {
  stretch: number
  dirX: number
  dirY: number
  squashX: number
  squashY: number
  /** How docked the shape is during a motion: 0 is the balloon of the bank, 1 fills a slot of "Em foco". */
  dock?: number
}

export interface GlassEntry {
  /** The card: the balloon fills its box. */
  box: HTMLElement
  /** The 2D canvas behind the card, larger than it (room for the drip and the waves). */
  canvas: HTMLCanvasElement
  color: string
  light: string
  deep: string
  seed: number
  /** In a slot of "Em foco": the shape fills the slot and does not breathe. */
  docked: boolean
  /** Called each frame before drawing. Returns the shape changes, or null when the balloon is at rest. */
  frame?: (now: number) => BubbleShapeFrame | null
  /** A look of its own instead of the balloon theme (the bubbles of "Progresso"). A new object redraws it. */
  theme?: BalloonTheme
}

interface Slot {
  entry: GlassEntry
  context: CanvasRenderingContext2D | null
  surface: [number, number, number] | null
  surfaceAt: number
  surfaceVersion: number
  pad: number
  sizeKey: string
  /** When it was last drawn: a balloon at rest is drawn a few times a second, one in motion every frame. */
  drawnAt: number
  /** When it was last found out of view (not drawn). */
  checkedAt: number
  /** The theme it was last drawn with: a new one redraws it at once. */
  theme: BalloonTheme | null
}

// Few balloons are drawn in one frame (the budget below), so a small atlas is enough: with antialias, a 2048 one
// took 80 MB of video memory and was resolved whole on every copy.
const TILE = 1024
const MAX_BUBBLE_PX = 512 // largest balloon drawn, in pixels
const SURFACE_REFRESH_MS = 1500
// Time for the balloons at rest in one frame, in ms of the main thread. Past it, the stalest wait for the next frame,
// so a bank with many balloons spreads the work instead of drawing all of them in the same frame.
const IDLE_BUDGET_MS = 3
// A frame that came this late (ms) means the page is busy (a drag, the physics of the bank): balloons at rest wait,
// one per frame at the most, so the work that the person sees comes first.
const LATE_FRAME_MS = 25
const REST: BubbleShapeFrame = { stretch: 0, dirX: 1, dirY: 0, squashX: 1, squashY: 1 }
// Speed of the homepage tones (the soft style's "Fluxo das cores" is a share of it). The homepage resting waves are
// 0.28 times its "Ondulação".
const HOMEPAGE_COLOR_FLOW = DEFAULT_BUBBLE_THEME.motion.colorFlow
const HOMEPAGE_BASE_DISTORT = 0.28
const homeGlass = DEFAULT_BUBBLE_THEME.glass

let renderer: WebGLRenderer | null = null
let failed = false
const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 3000)
camera.position.set(0, 0, 1000)

const uniforms = {
  // Shape (vertex shader).
  uTime: { value: 0 },
  uDistort: { value: 0 },
  uSeed: { value: 0 },
  uSize: { value: new Vector3(1, 1, 1) },
  uRound: { value: 2 },
  uBlob: { value: 0 },
  uIrregular: { value: 0 },
  uBlobPhase: { value: new Vector3(0, 0, 0) },
  uStretchDir: { value: new Vector2(1, 0) },
  uStretch: { value: 0 },
  uSquash: { value: new Vector2(1, 1) },
  // Colors.
  uFlowTime: { value: 0 },
  uColor: { value: new Color('#6366f1') },
  uLight: { value: new Color('#a5b4fc') },
  uDeep: { value: new Color('#4338ca') },
  // The soft style.
  uSaturation: { value: 1 },
  uDepth: { value: 0.5 },
  uInnerGlow: { value: 0.5 },
  uLightTone: { value: 0.75 },
  uHighlight: { value: 0.4 },
  uSharpness: { value: 0.3 },
  uGlint: { value: 0.3 },
  uRim: { value: 0.9 },
  uRimWidth: { value: 0.22 },
  uGrain: { value: 0.035 },
  // The homepage style: its glass as saved by the bubbles admin.
  uDensity: { value: homeGlass.density },
  uOpacity: { value: homeGlass.opacity },
  uEdgeOpacity: { value: homeGlass.edgeOpacity },
  uRimShine: { value: homeGlass.rimShine },
  uSoftHighlight: { value: homeGlass.softHighlight },
  uRimLight: { value: homeGlass.rimLight },
  uBeam: { value: new Color(DEFAULT_BUBBLE_THEME.backdrop.beamColor) },
  uBeamAmount: { value: DEFAULT_BUBBLE_THEME.backdrop.beamStrength },
  // Only the balloons: at 0 the glass is the homepage one.
  uRimTight: { value: 0 },
  uCenterShift: { value: 0 },
  uRimTint: { value: 0 },
  uLightTurn: { value: 0 },
}

const geometry = new SphereGeometry(1, 48, 32)

function addMesh(scene: Scene, material: ShaderMaterial, order: number) {
  const mesh = new Mesh(geometry, material)
  mesh.renderOrder = order
  mesh.frustumCulled = false
  scene.add(mesh)
}

const softScene = new Scene()
addMesh(
  softScene,
  new ShaderMaterial({
    vertexShader: APP_GLASS_VERTEX,
    fragmentShader: SOFT_FRAGMENT,
    uniforms,
    blending: NoBlending,
    depthWrite: false,
    depthTest: false,
  }),
  0,
)

// The homepage glass: pass 0 multiplies what is behind (the filter), pass 1 adds the body and the reflections, the
// last draw keeps the color and writes the outline to alpha.
const homeScene = new Scene()
const homeShared = { vertexShader: APP_GLASS_VERTEX, transparent: true, depthWrite: false, depthTest: false }
;[0, 1].forEach((pass) =>
  addMesh(
    homeScene,
    new ShaderMaterial({
      ...homeShared,
      uniforms: { ...uniforms, uPass: { value: pass } },
      fragmentShader: GLASS_FRAGMENT,
      blending: CustomBlending,
      blendSrc: pass === 0 ? ZeroFactor : OneFactor,
      blendDst: pass === 0 ? SrcColorFactor : OneFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
    }),
    pass,
  ),
)
addMesh(
  homeScene,
  new ShaderMaterial({
    ...homeShared,
    uniforms,
    fragmentShader: MASK_FRAGMENT,
    blending: CustomBlending,
    blendSrc: ZeroFactor,
    blendDst: OneFactor,
    blendSrcAlpha: OneFactor,
    blendDstAlpha: ZeroFactor,
  }),
  2,
)

/** Writes the look of the theme to the shared values. In the homepage style the soft values are not used. */
function applyTheme(theme: BalloonTheme) {
  uniforms.uSaturation.value = theme.color.saturation
  uniforms.uDepth.value = theme.color.depth
  uniforms.uInnerGlow.value = theme.color.innerGlow
  uniforms.uLightTone.value = theme.color.lightTone
  uniforms.uHighlight.value = theme.light.highlight
  uniforms.uSharpness.value = theme.light.sharpness
  uniforms.uGlint.value = theme.light.glint
  uniforms.uRim.value = theme.light.rim
  uniforms.uRimWidth.value = theme.light.rimWidth
  uniforms.uGrain.value = theme.texture.grain
  if (theme.style.look === 'homepage') {
    // The homepage glass, with the balloons' own values (admin, "Igual à página inicial").
    const glass = theme.homeGlass
    uniforms.uDensity.value = glass.density
    uniforms.uOpacity.value = glass.opacity
    uniforms.uEdgeOpacity.value = glass.edgeOpacity
    uniforms.uInnerGlow.value = glass.innerGlow
    uniforms.uSaturation.value = glass.saturation
    uniforms.uRimShine.value = glass.rimShine
    uniforms.uSoftHighlight.value = glass.softHighlight
    uniforms.uSharpness.value = glass.sharpness
    uniforms.uGlint.value = glass.glint
    uniforms.uRimLight.value = glass.rimLight
    uniforms.uBeamAmount.value = glass.beamStrength
    uniforms.uBeam.value.set(glass.beamColor)
    uniforms.uRimTight.value = 1 - glass.rimWidth
    uniforms.uCenterShift.value = glass.centerBrightness - 1
    uniforms.uRimTint.value = glass.rimTint
    uniforms.uLightTurn.value = (glass.lightAngle * Math.PI) / 180
  }
}

function ensureRenderer(): WebGLRenderer | null {
  if (renderer || failed) return renderer
  try {
    const canvas = document.createElement('canvas')
    renderer = new WebGLRenderer({ canvas, alpha: true, premultipliedAlpha: false, antialias: true })
    renderer.setPixelRatio(1)
    renderer.setSize(TILE, TILE, false)
    renderer.autoClear = false
    renderer.setScissorTest(true)
  } catch {
    failed = true
    renderer = null
  }
  return renderer
}

/** True when this browser can draw the glass (WebGL). Creates the renderer on the first call. */
export function glassSupported(): boolean {
  return ensureRenderer() !== null
}

// Surface color under a card, as sRGB 0..1. Tailwind colors are oklch(): a 1x1 canvas turns any CSS color into rgb.
let probe: CanvasRenderingContext2D | null = null
const cssColors = new Map<string, [number, number, number, number] | null>()
function cssColor(value: string): [number, number, number, number] | null {
  let color = cssColors.get(value)
  if (color === undefined) {
    color = readCssColor(value)
    cssColors.set(value, color)
  }
  return color
}

function readCssColor(value: string): [number, number, number, number] | null {
  probe ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!probe) return null
  probe.clearRect(0, 0, 1, 1)
  probe.fillStyle = '#000'
  probe.fillStyle = value
  probe.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data
  return [r / 255, g / 255, b / 255, a / 255]
}

function surfaceUnder(element: HTMLElement): [number, number, number] {
  const layers: [number, number, number, number][] = []
  let node: HTMLElement | null = element.parentElement
  while (node) {
    const background = getComputedStyle(node).backgroundColor
    if (background && background !== 'transparent' && background !== 'rgba(0, 0, 0, 0)') {
      const color = cssColor(background)
      if (color && color[3] > 0) {
        layers.push(color)
        if (color[3] >= 0.99) break
      }
    }
    node = node.parentElement
  }
  // From the deepest layer up, each one over the one below it. White when nothing has a color.
  let result: [number, number, number] = [1, 1, 1]
  for (let index = layers.length - 1; index >= 0; index -= 1) {
    const [r, g, b, a] = layers[index]
    result = [r * a + result[0] * (1 - a), g * a + result[1] * (1 - a), b * a + result[2] * (1 - a)]
  }
  return result
}

// The theme (light or dark) changes the surfaces: read them again.
let surfaceVersion = 0
if (typeof MutationObserver !== 'undefined') {
  new MutationObserver(() => {
    surfaceVersion += 1
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
}

/** Room around the card for the waves and the drip, in CSS pixels of the card. */
export function padOf(height: number): number {
  return Math.round(Math.max(16, height * 0.6))
}

const slots = new Set<Slot>()
let frameId = 0
// The theme whose look is in the shared values now (balloons with a theme of their own switch it).
let appliedTheme: BalloonTheme | null = null
let lastFrameAt = 0
const reducedMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
const startedAt = performance.now()

const mix = (a: number, b: number, t: number) => a + (b - a) * t

function draw(now: number) {
  frameId = 0
  const gl = ensureRenderer()
  if (!gl || slots.size === 0) return
  frameId = requestAnimationFrame(draw)

  const balloonTheme = getBalloonTheme()
  const themeOf = (slot: Slot) => slot.entry.theme ?? balloonTheme
  const seconds = reducedMotion ? 0 : (now - startedAt) / 1000
  const context = gl.getContext()
  const viewWidth = window.innerWidth
  const viewHeight = window.innerHeight

  // All balloons are drawn side by side on the renderer (an atlas) first, and copied to their canvases after:
  // copying from WebGL waits for the GPU, so it happens once per atlas, not once per balloon.
  const copies: { slot: Slot; x: number; y: number; width: number; height: number }[] = []
  let cursorX = 0
  let cursorY = 0
  let rowHeight = 0
  const copyAll = () => {
    for (const copy of copies) {
      const target = copy.slot.context
      if (!target) continue
      target.clearRect(0, 0, copy.width, copy.height)
      target.drawImage(gl.domElement, copy.x, copy.y, copy.width, copy.height, 0, 0, copy.width, copy.height)
    }
    copies.length = 0
    cursorX = 0
    cursorY = 0
    rowHeight = 0
  }

  // Balloons in motion are drawn every frame. The others a few times a second (theme), the stalest first and within
  // the budget, or one per frame while the page is busy.
  const late = lastFrameAt > 0 && now - lastFrameAt > LATE_FRAME_MS
  lastFrameAt = now
  const queue: { slot: Slot; shape: BubbleShapeFrame; resting: boolean }[] = []
  const resting: Slot[] = []
  for (const slot of slots) {
    const shapeFrame = slot.entry.frame?.(now) ?? null
    if (shapeFrame) queue.push({ slot, shape: shapeFrame, resting: false })
    // A new theme (the admin page) redraws the balloon at once.
    else if (slot.theme !== themeOf(slot) || now - Math.max(slot.drawnAt, slot.checkedAt) >= 1000 / themeOf(slot).performance.idleFps)
      resting.push(slot)
  }
  resting.sort((a, b) => Math.max(a.drawnAt, a.checkedAt) - Math.max(b.drawnAt, b.checkedAt))
  for (const slot of resting) queue.push({ slot, shape: REST, resting: true })
  const frameStart = performance.now()
  let restingDrawn = 0

  for (const { slot, shape, resting: isResting } of queue) {
    // A balloon never drawn (its canvas is empty) or a new theme: now, whatever the budget.
    const theme = themeOf(slot)
    if (isResting && slot.drawnAt > 0 && slot.theme === theme) {
      if (late ? restingDrawn >= 1 : performance.now() - frameStart > IDLE_BUDGET_MS) continue
    }
    const { entry } = slot
    const { box, canvas } = entry
    if (theme !== appliedTheme) {
      appliedTheme = theme
      applyTheme(theme)
    }
    const homepage = theme.style.look === 'homepage'
    const scene = homepage ? homeScene : softScene
    const dpr = Math.min(window.devicePixelRatio || 1, theme.performance.resolution)
    const { shape: shapeTheme } = theme
    if (!box.isConnected) continue
    const width = box.offsetWidth
    const height = box.offsetHeight
    if (width === 0 || height === 0) continue

    const pad = padOf(height)
    const sizeKey = `${width}x${height}`
    if (pad !== slot.pad || sizeKey !== slot.sizeKey) {
      // A canvas does not stretch to its insets: its CSS size is set here, in pixels of the card.
      slot.pad = pad
      slot.sizeKey = sizeKey
      canvas.style.left = `${-pad}px`
      canvas.style.top = `${-pad}px`
      canvas.style.width = `${width + pad * 2}px`
      canvas.style.height = `${height + pad * 2}px`
    }
    const rect = canvas.getBoundingClientRect()
    if (rect.right < 0 || rect.bottom < 0 || rect.left > viewWidth || rect.top > viewHeight) {
      // Out of view: checked again later, so it does not hold the place of those in view.
      slot.checkedAt = now
      continue
    }

    const totalWidth = width + pad * 2
    const totalHeight = height + pad * 2
    const zoom = rect.width > 0 ? rect.width / totalWidth : 1
    let scale = zoom * dpr
    scale = Math.min(scale, MAX_BUBBLE_PX / totalWidth, MAX_BUBBLE_PX / totalHeight)
    const pixelWidth = Math.max(1, Math.round(totalWidth * scale))
    const pixelHeight = Math.max(1, Math.round(totalHeight * scale))
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth
      canvas.height = pixelHeight
      slot.context = null
    }
    slot.context ??= canvas.getContext('2d')
    if (!slot.context) continue

    if (!slot.surface || now - slot.surfaceAt > SURFACE_REFRESH_MS || slot.surfaceVersion !== surfaceVersion) {
      slot.surface = surfaceUnder(box)
      slot.surfaceAt = now
      slot.surfaceVersion = surfaceVersion
    }

    // Next place on the atlas; when it is full, copy what is there and start again.
    if (cursorX + pixelWidth > TILE) {
      cursorX = 0
      cursorY += rowHeight
      rowHeight = 0
    }
    if (cursorY + pixelHeight > TILE) copyAll()
    const x = cursorX
    const y = cursorY
    cursorX += pixelWidth
    rowHeight = Math.max(rowHeight, pixelHeight)

    camera.left = -totalWidth / 2
    camera.right = totalWidth / 2
    camera.top = totalHeight / 2
    camera.bottom = -totalHeight / 2
    camera.updateProjectionMatrix()

    // The shape: the balloon of the bank, the slot of "Em foco", or between the two during a motion.
    const dock = shape.dock ?? (entry.docked ? 1 : 0)
    const halfWidth = width / 2
    const halfHeight = height / 2
    // In a slot the glass is flat and 6 px larger than the slot on each side; the card cuts it at the slot, so its
    // pale rim falls outside and the slot is all color, corners too.
    uniforms.uSize.value.set(
      halfWidth + 6 * dock,
      halfHeight + 6 * dock,
      Math.min(halfWidth, halfHeight) * mix(shapeTheme.thickness, 0.3, dock),
    )
    uniforms.uRound.value = mix(shapeTheme.round, shapeTheme.dockedRound, dock)
    uniforms.uBlob.value = shapeTheme.capsule * (1 - dock)
    uniforms.uIrregular.value = shapeTheme.irregular * (1 - dock)
    uniforms.uBlobPhase.value.set(entry.seed * 1.7, entry.seed * 2.9 + 1, entry.seed * 4.3 + 2)
    uniforms.uDistort.value = (homepage ? HOMEPAGE_BASE_DISTORT * theme.homeGlass.ripple : theme.motion.ripple) * (1 - dock)
    uniforms.uSeed.value = entry.seed
    uniforms.uTime.value = seconds * 0.9 + entry.seed * 7
    // Each balloon has its own speed in the color flow (theme "Ritmo próprio das cores"), so they do not move
    // together: from 40% slower to 40% faster at the most, picked from the seed.
    const flowSpeed = 1 + theme.motion.flowVariety * 0.4 * (((entry.seed * 0.618034) % 1) * 2 - 1)
    uniforms.uFlowTime.value =
      seconds * 0.9 * flowSpeed * (homepage ? theme.homeGlass.colorFlow : HOMEPAGE_COLOR_FLOW * theme.color.flow) +
      entry.seed * 7
    uniforms.uColor.value.set(entry.color)
    uniforms.uLight.value.set(entry.light)
    uniforms.uDeep.value.set(entry.deep)
    uniforms.uStretch.value = shape.stretch
    uniforms.uStretchDir.value.set(shape.dirX, shape.dirY)
    uniforms.uSquash.value.set(shape.squashX, shape.squashY)

    // GL counts y from the bottom.
    gl.setViewport(x, TILE - y - pixelHeight, pixelWidth, pixelHeight)
    gl.setScissor(x, TILE - y - pixelHeight, pixelWidth, pixelHeight)
    const [r, g, b] = slot.surface
    context.colorMask(true, true, true, true)
    context.clearColor(r, g, b, 0)
    context.clear(context.COLOR_BUFFER_BIT)
    gl.render(scene, camera)
    copies.push({ slot, x, y, width: pixelWidth, height: pixelHeight })
    slot.drawnAt = now
    slot.theme = theme
    if (isResting) restingDrawn += 1
  }
  copyAll()
}

/** Starts drawing a balloon. Returns the function that stops it. */
export function registerGlass(entry: GlassEntry): () => void {
  const slot: Slot = {
    entry,
    context: null,
    surface: null,
    surfaceAt: 0,
    surfaceVersion: -1,
    pad: -1,
    sizeKey: '',
    drawnAt: 0,
    checkedAt: 0,
    theme: null,
  }
  slots.add(slot)
  if (!frameId) frameId = requestAnimationFrame(draw)
  return () => {
    slots.delete(slot)
  }
}
