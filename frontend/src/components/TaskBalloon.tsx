import type { ReactNode } from 'react'
import { useBalloonTheme } from '@/controllers/balloonThemeStore'
import { GlassBubble } from './glass/GlassBubble'

interface TaskBalloonProps {
  name: string
  color: string
  seedKey: string
  /** The "⋯" menu, inside the balloon on the right. */
  menu?: ReactNode
}

/**
 * A task (MainTask) as a balloon: the big one, with its steps around it in the bank. Used by the bank and by the
 * preview of the balloons admin. Size and text come from the balloon theme; the parent is `relative` and takes the
 * size of the balloon.
 */
export function TaskBalloon({ name, color, seedKey, menu }: TaskBalloonProps) {
  const theme = useBalloonTheme()
  return (
    <>
      <GlassBubble
        color={color}
        seedKey={seedKey}
        className="justify-center px-11"
        style={{ width: theme.shape.taskWidth, height: theme.shape.taskHeight, fontSize: theme.text.taskSize }}
        contentClassName="bubble-text line-clamp-2 text-center font-heading leading-tight break-words"
      >
        {name}
      </GlassBubble>
      {menu && (
        <div className="absolute top-1/2 right-2.5 z-[2] -translate-y-1/2 cursor-default rounded-full bg-background/80 shadow-sm">
          {menu}
        </div>
      )}
    </>
  )
}
