import { useContext } from 'react'
import { AttachmentsContext, type AttachmentsContextValue } from './attachmentsContext'

export function useAttachments(): AttachmentsContextValue {
  const value = useContext(AttachmentsContext)
  if (value === null) throw new Error('useAttachments must be used inside AttachmentsProvider')
  return value
}
