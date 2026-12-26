import type { SQL } from 'drizzle-orm'
import { and, asc, desc, eq, isNotNull, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { task, account, todo } from '../../db/schema'
import { db } from '../../db/client'

const querySchema = z.object({
  kind: z.enum(['reminder', 'waiting_for']).optional(),
  /** open (default), done (archive) or all (open and done of one task) */
  status: z.enum(['open', 'done', 'all']).default('open'),
  taskId: z.coerce.number().int().positive().optional(),
}).refine(query => query.status !== 'all' || query.taskId !== undefined, 'Aufgabe fehlt')

export default defineEventHandler(async (event) => {
  const query = await getValidatedQuery(event, querySchema.parse)
  const filter: SQL[] = []
  if (query.status === 'open') filter.push(isNull(todo.doneAt))
  if (query.status === 'done') filter.push(isNotNull(todo.doneAt))
  if (query.kind) filter.push(eq(todo.kind, query.kind))
  if (query.taskId) filter.push(eq(todo.taskId, query.taskId))

  const rows = db.select(todoWithReference)
    .from(todo)
    .leftJoin(task, eq(task.id, todo.taskId))
    .leftJoin(account, eq(account.id, todo.accountId))
    .where(and(...filter))
    .orderBy(...(query.status === 'done' ? [desc(todo.doneAt)] : [asc(todo.sortOrder), asc(todo.id)]))

  return query.status === 'open' ? rows.limit(500) : rows
})
