import { useEffect, useMemo, useRef, useState } from 'react'
import { useProgressTheme } from '@/controllers/progressThemeStore'
import { cn } from '@/lib/utils'
import { bubbleColorsOf, weekSummaryOf, type Cycle } from '@/models/progressCycle'
import { bubbleSizeOf, dotSizeOf, spiralLayout } from '@/models/progressTheme'
import { ProgressBubble } from './ProgressBubble'

interface MonthSpiralProps {
  cycle: Cycle
  /** Index of the week open in the panel, to mark it. */
  selectedWeek: number | null
  onPickWeek: (index: number) => void
  className?: string
}

/** Room a label takes (its widest, and about two lines), to fit the drawing around everything. */
const LABEL_WIDTH = 208
const MARGIN = 16

/**
 * The spiral of a month, as in the reference poster: the line goes from the middle out, one dot per day (larger on
 * busier days) and one glass bubble per week (larger with more steps, in the colors of its tasks), with the dates
 * beside them. The drawing fits around the line, the bubbles and the labels, and shrinks to fit the width.
 */
export function MonthSpiral({ cycle, selectedWeek, onPickWeek, className }: MonthSpiralProps) {
  const theme = useProgressTheme()
  const area = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const element = area.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const layout = useMemo(() => {
    const { points, path } = spiralLayout(cycle.days.length, theme.spiral)
    const labelHeight = theme.labels.dateSize * 1.25 + theme.labels.detailSize * 2.6
    const weeks = cycle.weeks.map((week, index) => {
      const point = points[Math.min(index * 7 + 3, points.length - 1)] ?? { x: 0, y: 0 }
      const diameter = bubbleSizeOf(week.steps.length, theme.bubbles)
      const hit = Math.max(diameter, 28)
      // The label goes outward, away from the middle of the spiral.
      const distance = Math.hypot(point.x, point.y) || 1
      const reach = hit / 2 + theme.labels.gap
      const labelX = point.x + (point.x / distance) * reach
      const labelY = point.y + (point.y / distance) * reach
      return { week, point, diameter, hit, labelX, labelY, onRight: point.x >= 0 }
    })
    // Everything the drawing must hold: the days, the bubbles and the labels.
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    const hold = (left: number, top: number, right: number, bottom: number) => {
      minX = Math.min(minX, left)
      minY = Math.min(minY, top)
      maxX = Math.max(maxX, right)
      maxY = Math.max(maxY, bottom)
    }
    for (const point of points) hold(point.x - 10, point.y - 10, point.x + 10, point.y + 10)
    for (const item of weeks) {
      const half = item.hit / 2 + 8
      hold(item.point.x - half, item.point.y - half, item.point.x + half, item.point.y + half)
      const left = item.onRight ? item.labelX : item.labelX - LABEL_WIDTH
      hold(left, item.labelY - labelHeight / 2, left + LABEL_WIDTH, item.labelY + labelHeight / 2)
    }
    if (!Number.isFinite(minX)) hold(-100, -100, 100, 100)
    return {
      points,
      path,
      weeks,
      offsetX: MARGIN - minX,
      offsetY: MARGIN - minY,
      stageWidth: maxX - minX + MARGIN * 2,
      stageHeight: maxY - minY + MARGIN * 2,
    }
  }, [cycle, theme])

  const { points, path, weeks, offsetX, offsetY, stageWidth, stageHeight } = layout
  const scale = width > 0 ? Math.min(1, Math.min(width, theme.spiral.size) / stageWidth) : 0
  // The lived part of the line (up to today, or all of it in a closed month) is solid; the rest is dotted and faint.
  const todayIndex = cycle.days.findIndex((day) => day.today)
  const lastLived = todayIndex >= 0 ? todayIndex : cycle.days.every((day) => day.future) ? 0 : cycle.days.length - 1
  const lived = cycle.days.length > 1 ? lastLived / (cycle.days.length - 1) : 1

  return (
    <div ref={area} className={cn('flex w-full justify-center overflow-hidden', className)} style={{ height: stageHeight * scale }}>
      <div style={{ width: stageWidth * scale, height: stageHeight * scale }}>
        <div
          className="relative origin-top-left"
          style={{
            width: stageWidth,
            height: stageHeight,
            transform: `scale(${scale})`,
            visibility: scale > 0 ? 'visible' : 'hidden',
          }}
        >
          <svg width={stageWidth} height={stageHeight} className="absolute inset-0" aria-hidden>
            <g transform={`translate(${offsetX} ${offsetY})`}>
              <path
                d={path}
                fill="none"
                stroke={theme.line.color}
                strokeWidth={theme.line.width}
                strokeLinecap="round"
                opacity={theme.line.opacity * theme.days.futureOpacity}
                strokeDasharray="2 5"
              />
              <path
                d={path}
                fill="none"
                stroke={theme.line.color}
                strokeWidth={theme.line.width}
                strokeLinecap="round"
                opacity={theme.line.opacity}
                pathLength={1}
                strokeDasharray={`${lived} 2`}
              />
              {cycle.days.map((day, index) => {
                const point = points[index]
                if (!point) return null
                const dot = dotSizeOf(day.done, theme.days)
                return (
                  <g key={day.key}>
                    {/* Every day is a small tick on the line; days with steps get a dot that grows with them. */}
                    <circle
                      cx={point.x}
                      cy={point.y}
                      r={Math.max(1, theme.line.width * 0.9)}
                      fill={theme.line.color}
                      opacity={(day.future ? theme.days.futureOpacity : 1) * theme.line.opacity}
                    />
                    {dot > 0 && <circle cx={point.x} cy={point.y} r={dot / 2} fill={theme.days.color} />}
                    {day.today && (
                      <circle
                        cx={point.x}
                        cy={point.y}
                        r={Math.max(dot / 2, 3) + 4}
                        fill="none"
                        stroke={theme.days.color}
                        strokeWidth={1.5}
                      />
                    )}
                  </g>
                )
              })}
            </g>
          </svg>

          {weeks.map(({ week, point, diameter, hit, labelX, labelY, onRight }, index) => {
            const colors = bubbleColorsOf(week.tasks)
            const selected = selectedWeek === index
            const name = `Semana ${week.label}: ${weekSummaryOf(week)}`
            return (
              <div key={week.key}>
                <button
                  type="button"
                  onClick={() => onPickWeek(index)}
                  aria-label={name}
                  aria-pressed={selected}
                  title={name}
                  className="absolute grid -translate-x-1/2 -translate-y-1/2 cursor-pointer place-content-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  style={{ left: point.x + offsetX, top: point.y + offsetY, width: hit, height: hit }}
                >
                  {colors && diameter > 0 ? (
                    <ProgressBubble colors={colors} size={diameter} seedKey={week.key} />
                  ) : (
                    // A week with nothing done: a ring on the line; dashed while it has not come yet.
                    <span
                      className={cn('block size-4 rounded-full border-2 bg-background', week.future && 'border-dashed')}
                      style={{ borderColor: theme.line.color, opacity: week.future ? theme.days.futureOpacity + 0.2 : 0.8 }}
                    />
                  )}
                  {(selected || week.current) && (
                    <span
                      aria-hidden
                      className={cn('pointer-events-none absolute -inset-1.5 rounded-full border', !selected && 'border-dashed')}
                      style={{ borderColor: theme.days.color, opacity: selected ? 0.9 : 0.5 }}
                    />
                  )}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => onPickWeek(index)}
                  className={cn('absolute -translate-y-1/2 cursor-pointer leading-tight', onRight ? 'text-left' : '-translate-x-full text-right')}
                  style={{ left: labelX + offsetX, top: labelY + offsetY, maxWidth: LABEL_WIDTH }}
                >
                  <span
                    className="block font-display font-semibold tracking-[-0.01em] whitespace-nowrap"
                    style={{ fontSize: theme.labels.dateSize, color: theme.labels.dateColor }}
                  >
                    {week.label}
                  </span>
                  <span className="mt-0.5 block text-muted-foreground" style={{ fontSize: theme.labels.detailSize }}>
                    {week.current ? `Esta semana · ${weekSummaryOf(week)}` : weekSummaryOf(week)}
                  </span>
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
