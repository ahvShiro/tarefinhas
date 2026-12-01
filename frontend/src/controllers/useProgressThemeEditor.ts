import { useContext } from 'react'
import { ProgressThemeEditorContext, type ProgressThemeEditorValue } from './progressThemeEditorContext'

export function useProgressThemeEditor(): ProgressThemeEditorValue {
  const value = useContext(ProgressThemeEditorContext)
  if (value === null) throw new Error('useProgressThemeEditor must be used inside ProgressThemeEditorProvider')
  return value
}
