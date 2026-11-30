import { useLayoutEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { useBalloonTheme } from '@/controllers/balloonThemeStore'
import { cn } from '@/lib/utils'
import { glassTonesOf, glowRgbOf, seedOf } from '@/models/bubbleTones'
import { followMotion, landMotion, pourMotion, resetMotion, takeMotion, type MotionFrame } from './bubbleMotion'
import { getGlass, useGlassStatus } from './glassClient'

interface GlassBubbleProps {
  /** Color of the task (`#rrggbb`): the 3 tones of the balloon come from it. */
  color: string
  /** Gives each balloon its own breathing and flow (the step or task id). */
  seedKey: string
  /** Step id: plays the motion that a drop left for it (pour into "Em foco", land in the bank). */
  motionKey?: string
  /** The copy under the pointer while dragging: swells off and trails like a drop. */
  follow?: boolean
  /** The drag copy left a slot of "Em foco": it starts with the slot shape. */
  followFromSlot?: boolean
  /** In a slot of "Em foco": fills the slot and does not breathe. */
  docked?: boolean
  className?: string
  contentClassName?: string
  style?: CSSProperties
  children: ReactNode
}

/**
 * A card drawn as a balloon (`glassRenderer`): its shape, look, glow, breath and text style follow the balloon theme
 * (admin, "Balões do sistema"). The balloon fills the box of the card; the text stays above it. Until the renderer
 * loads, or without WebGL, a CSS gradient in the same tones takes its place.
 */
export function GlassBubble({
  color,
  seedKey,
  motionKey,
  follow,
  followFromSlot,
  docked,
  className,
  contentClassName,
  style,
  children,
}: GlassBubbleProps) {
  const status = useGlassStatus()
  const boxRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const backingRef = useRef<HTMLSpanElement>(null)
  const theme = useBalloonTheme()
  const tones = useMemo(() => glassTonesOf(color, theme.tones), [color, theme.tones])
  const seed = seedOf(seedKey)
  const ready = status === 'ready'
  const isDocked = Boolean(docked)

  useLayoutEffect(() => {
    const glass = ready ? getGlass() : null
    const box = boxRef.current
    const canvas = canvasRef.current
    if (!glass || !box || !canvas) return
    const target = { box, canvas, content: contentRef.current, backing: backingRef.current }
    const start = performance.now()
    const queued = motionKey ? takeMotion(motionKey) : undefined
    let motion: MotionFrame | undefined = follow
      ? followMotion(target, start, followFromSlot ? { from: 1, to: 0 } : undefined)
      : queued?.kind === 'pour'
        ? pourMotion(target, queued.from, start, { from: 0, to: isDocked ? 1 : 0 })
        : queued?.kind === 'land'
          ? landMotion(target, start)
          : undefined
    // The first frame is drawn on the next animation frame: start already in the motion's first place.
    motion?.(start)
    const stop = glass.registerGlass({
      box,
      canvas,
      ...tones,
      seed,
      docked: isDocked,
      frame: (now) => {
        if (!motion) return null
        const result = motion(now)
        if (!result) motion = undefined
        return result
      },
    })
    return () => {
      stop()
      resetMotion(target)
    }
  }, [ready, tones, seed, motionKey, follow, followFromSlot, isDocked])

  const textStyle = {
    '--balloon-text-weight': theme.text.weight,
    '--balloon-text-shadow': theme.text.shadow,
    '--balloon-text-color': theme.text.color,
  } as CSSProperties
  const capsule = theme.shape.capsule >= 0.5

  return (
    <div
      ref={boxRef}
      className={cn(
        'relative flex items-center',
        // In a slot, the drawing is cut at the slot (it is drawn a little larger, so the slot is all color).
        isDocked && 'overflow-hidden',
        // Breath 0 (theme): no animation at all, not one that scales to 1 forever.
        !isDocked && !follow && ready && theme.motion.breath > 0 && 'balloon-breathe',
        className,
      )}
      style={
        ready
          ? ({
              // Simple breath (index.css): each balloon at its own moment.
              '--breath': theme.motion.breath,
              '--breath-seconds': `${theme.motion.breathSeconds}s`,
              animationDelay: `${-(seed / 10) * theme.motion.breathSeconds}s`,
              ...textStyle,
              ...style,
            } as CSSProperties)
          : {
              // Close to the balloon, while it loads or without WebGL.
              background: `radial-gradient(ellipse at 40% 45%, ${tones.light} 0%, ${tones.color} 55%, ${tones.deep} 100%)`,
              borderRadius: isDocked ? '0.4rem' : capsule ? '9999px' : '50%',
              ...textStyle,
              ...style,
            }
      }
    >
      {/* Light around the balloon (not in a slot of "Em foco": there it fills the slot). */}
      {!isDocked && theme.glow.strength > 0 && theme.glow.size > 0 && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            borderRadius: capsule ? '9999px' : '50%',
            boxShadow: `0 0 ${theme.glow.size}px ${theme.glow.size / 4}px rgb(${glowRgbOf(color, theme.glow.tint)} / ${theme.glow.strength})`,
          }}
        />
      )}
      {/* In a slot of "Em foco": the task color under the glass, so the step fills the whole slot. */}
      {ready && isDocked && (
        <span
          ref={backingRef}
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: `linear-gradient(100deg, ${tones.deep}, ${tones.color})` }}
        />
      )}
      {ready && <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute" />}
      <div ref={contentRef} className={cn('relative w-full', contentClassName)}>
        {/* A soft dark veil just behind the text (theme), so it reads on light parts. It fades with the text. */}
        {theme.text.veil > 0 && (
          <span
            aria-hidden
            className="pointer-events-none absolute -inset-x-3 -inset-y-2"
            style={{
              background: `radial-gradient(closest-side, rgb(0 0 0 / ${theme.text.veil * 0.55}), rgb(0 0 0 / ${theme.text.veil * 0.3}) 55%, transparent)`,
            }}
          />
        )}
        {children}
      </div>
    </div>
  )
}
