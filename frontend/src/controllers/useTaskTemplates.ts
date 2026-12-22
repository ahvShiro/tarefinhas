import { useContext } from 'react'
import { TaskTemplatesContext, type TaskTemplatesContextValue } from './taskTemplatesContext'

/** The task templates of the person who is in, and the actions to save and delete them. */
export function useTaskTemplates(): TaskTemplatesContextValue {
  const value = useContext(TaskTemplatesContext)
  if (value === null) throw new Error('useTaskTemplates must be used inside TaskTemplatesProvider')
  return value
}
