import { z } from 'zod'
import { pastTimestampSchema } from './taskLog'
import type { IsoDate } from './time'

export const ENTRY_TEXT_MAX_LENGTH = 280

export const ENTRY_TOO_LONG_MESSAGE = `Ein Eintrag darf höchstens ${ENTRY_TEXT_MAX_LENGTH} Zeichen haben`

export type EntryCategory = 'problem' | 'learned' | 'info' | 'meeting'

export const ENTRY_CATEGORIES: { category: EntryCategory, label: string }[] = [
  { category: 'problem', label: 'Problem' },
  { category: 'learned', label: 'Gelernt' },
  { category: 'info', label: 'Info' },
  { category: 'meeting', label: 'Meeting' },
]

export function entryCategoryLabel(category: EntryCategory): string {
  const definition = ENTRY_CATEGORIES.find(entry => entry.category === category)
  if (!definition) throw new Error(`Unknown entry category: ${category}`)
  return definition.label
}

export const entryFields = z.object({
  text: z.string().trim().min(1).max(ENTRY_TEXT_MAX_LENGTH),
  category: z.enum(['problem', 'learned', 'info', 'meeting']).nullable(),
  taskId: z.number().int().positive().nullable(),
})

export const entryCreateSchema = entryFields.partial().required({ text: true }).extend({
  createdAt: pastTimestampSchema.optional(),
})

export const entryPatchSchema = entryFields.partial().refine(values => Object.keys(values).length > 0, 'Keine Änderung angegeben')

export interface EntryView {
  id: number
  text: string
  category: EntryCategory | null
  taskId: number | null
  createdAt: string
  taskKey: string | null
  taskTitle: string | null
  accountColor: string | null
}

export function entriesOfDay<T extends { createdAt: string }>(entries: T[], date: IsoDate, toDay: (timestamp: string) => IsoDate): T[] {
  return entries
    .filter(entry => toDay(entry.createdAt) === date)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}
