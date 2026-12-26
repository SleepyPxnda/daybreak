import { getTableColumns } from 'drizzle-orm'
import { z } from 'zod'
import { task, account, todo } from '../db/schema'
import { dateSchema } from '#shared/utils/settings'
import { pastTimestampSchema } from '#shared/utils/taskLog'
import { TODO_TEXT_MAX_LENGTH, todoCommentSchema } from '#shared/utils/todos'

/** Fields without defaults - basis for PATCH. */
export const todoFields = z.object({
  kind: z.enum(['reminder', 'waiting_for']),
  horizon: z.enum(['near', 'long']).nullable(),
  text: z.string().trim().min(1).max(TODO_TEXT_MAX_LENGTH),
  comment: todoCommentSchema,
  person: z.string().trim().max(100).transform(w => w || null).nullable(),
  followUpDate: dateSchema.nullable(),
  dueDate: dateSchema.nullable(),
  taskId: z.number().int().positive().nullable(),
  accountId: z.number().int().positive().nullable(),
})

export const todoCreateSchema = todoFields.partial().required({ kind: true, text: true }).extend({
  /** Both only used to restore a deleted todo */
  doneAt: pastTimestampSchema.optional(),
  createdAt: pastTimestampSchema.optional(),
})

/** Discard fields that do not fit the kind (who/follow-up only for waiting-for, due/horizon only for reminder). */
export function cleanTodo<T extends Partial<z.infer<typeof todoFields>>>(kind: string, data: T): T {
  const clean = { ...data }
  if (kind !== 'waiting_for') {
    if ('person' in clean) clean.person = null
    if ('followUpDate' in clean) clean.followUpDate = null
  }
  if (kind !== 'reminder') {
    if ('dueDate' in clean) clean.dueDate = null
    if ('horizon' in clean) clean.horizon = null
  }
  return clean
}

/** Todo + reference (task/account) for display - for queries with LEFT JOIN on task/account. */
export const todoWithReference = {
  ...getTableColumns(todo),
  taskKey: task.key,
  taskTitle: task.title,
  accountName: account.name,
  accountColor: account.color,
}
