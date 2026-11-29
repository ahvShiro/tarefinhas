import { useContext } from 'react'
import { BalloonThemeEditorContext, type BalloonThemeEditorValue } from './balloonThemeEditorContext'

export function useBalloonThemeEditor(): BalloonThemeEditorValue {
  const value = useContext(BalloonThemeEditorContext)
  if (value === null) throw new Error('useBalloonThemeEditor must be used inside BalloonThemeEditorProvider')
  return value
}
