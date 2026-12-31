import { z } from 'zod'
import { dateSchema, timeSchema } from './settings'
import { pastTimestampSchema } from './taskLog'

export const blockRestoreSchema = z.object({
  date: dateSchema,
  start: timeSchema,
  end: timeSchema,
  kind: z.enum(['work', 'break']),
  status: z.enum(['planned', 'booked']),
  taskId: z.number().int().positive().nullable(),
  accountId: z.number().int().positive().nullable(),
  note: z.string().nullable(),
  templateId: z.number().int().positive().nullable(),
  calendarKey: z.string().min(1).nullable(),
  calendarDetached: z.boolean(),
  calendarAssignmentOverride: z.boolean(),
  createdAt: pastTimestampSchema,
})
