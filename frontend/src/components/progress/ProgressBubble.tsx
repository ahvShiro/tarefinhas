import { useLayoutEffect, useMemo, useRef, type CSSProperties } from 'react'
import { getBalloonTheme, useBalloonTheme } from '@/controllers/balloonThemeStore'
import { useProgressTheme } from '@/controllers/progressThemeStore'
import { cn } from '@/lib/utils'
import type { BalloonTheme } from '@/models/balloonTheme'
import { glassTonesOf, seedOf } from '@/models/bubbleTones'
import type { ProgressTheme } from '@/models/progressTheme'
import { getGlass, useGlassStatus } from '../glass/glassClient'

// One look object per pair of themes: the renderer redraws a bubble when its look is a new object.
const looks = new WeakMap<ProgressTheme, WeakMap<BalloonTheme, BalloonTheme>>()

/** The look of the "Progresso" bubbles: the homepage glass (values of the progress theme), round, clean. */
function lookOf(progress: ProgressTheme, balloons: BalloonTheme): BalloonTheme {
  let byBalloons = looks.get(progress)
  if (!byBalloons) {
    byBalloons = new WeakMap()
    looks.set(progress, byBalloons)
  }
  let look = byBalloons.get(balloons)
  if (!look) {
    look = {
      ...balloons,
      style: { look: 'homepage' },
      homeGlass: progress.glass,
      shape: { ...balloons.shape, capsule: 0, round: 2, irregular: 0, thickness: progress.bubbles.thickness },
      motion: { ...balloons.motion, flowVariety: 1 },
    }
    byBalloons.set(balloons, look)
  }
  return look
}

interface ProgressBubbleProps {
  /** The 3 colors (`#rrggbb`) of the tasks with most steps: the body, the light tone and the deep tone. */
  colors: [string, string, string]
  /** Diameter in pixels. */
  size: number
  /** Gives each bubble its own breath and flow. */
  seedKey: string
  className?: string
}

/**
 * A round glass bubble like the homepage ones, for a week or a month of "Progresso". It is drawn by the same renderer
 * as the balloons of the app (one WebGL for all), with a look of its own. Until it loads, or without WebGL, a CSS
 * gradient in the same colors.
 */
export function ProgressBubble({ colors, size, seedKey, className }: ProgressBubbleProps) {
  const status = useGlassStatus()
  const progress = useProgressTheme()
  const balloons = useBalloonTheme()
  const boxRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const look = lookOf(progress, balloons)
  const tones = useMemo(() => {
    const recipe = getBalloonTheme().tones
    return {
      color: glassTonesOf(colors[0], recipe).color,
      light: glassTonesOf(colors[1], recipe).light,
      deep: glassTonesOf(colors[2], recipe).deep,
    }
  }, [colors])
  const seed = seedOf(seedKey)
  const ready = status === 'ready'

  useLayoutEffect(() => {
    const glass = ready ? getGlass() : null
    const box = boxRef.current
    const canvas = canvasRef.current
    if (!glass || !box || !canvas) return
    return glass.registerGlass({ box, canvas, ...tones, seed, docked: false, theme: look })
  }, [ready, tones, seed, look])

  const { breath, breathSeconds } = progress.bubbles
  return (
    <div
      ref={boxRef}
      aria-hidden
      className={cn('relative rounded-full', ready && breath > 0 && 'balloon-breathe', className)}
      style={
        {
          width: size,
          height: size,
          '--breath': breath,
          '--breath-seconds': `${breathSeconds}s`,
          animationDelay: `${-(seed / 10) * breathSeconds}s`,
          background: ready
            ? undefined
            : `radial-gradient(circle at 38% 35%, ${tones.light} 0%, ${tones.color} 55%, ${tones.deep} 100%)`,
        } as CSSProperties
      }
    >
      {ready && <canvas ref={canvasRef} className="pointer-events-none absolute" />}
    </div>
  )
}
