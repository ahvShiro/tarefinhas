import {
  FileIcon,
  FileMusicIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  ImageIcon,
  PresentationIcon,
  StickyNoteIcon,
  type LucideProps,
} from 'lucide-react'
import { fileFamilyOf, type FileFamily, type StepAttachment } from '@/models/stepAttachment'

const FAMILY_ICONS: Record<FileFamily, typeof FileIcon> = {
  pdf: FileTextIcon,
  text: FileTextIcon,
  document: FileIcon,
  sheet: FileSpreadsheetIcon,
  slides: PresentationIcon,
  audio: FileMusicIcon,
}

/** The icon of a file, by its kind (from the name). */
export function FileTypeIcon({ name, ...props }: LucideProps & { name: string }) {
  const Icon = FAMILY_ICONS[fileFamilyOf(name)]
  return <Icon {...props} />
}

/** The icon of an attachment: photo, text, or the kind of file. */
export function AttachmentIcon({ attachment, ...props }: LucideProps & { attachment: StepAttachment }) {
  if (attachment.kind === 'photo') return <ImageIcon {...props} />
  if (attachment.kind === 'text') return <StickyNoteIcon {...props} />
  return <FileTypeIcon name={attachment.name} {...props} />
}
