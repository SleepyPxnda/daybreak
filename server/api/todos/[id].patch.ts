import { eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { todo } from '../../db/schema'
import { db } from '../../db/client'

const schema = todoFields.partial().extend({
  /** done / discussed (true) or reopen (false) */
  done: z.boolean().optional(),
})

export default defineEventHandler(async (event) => {
  const id = await idFromRoute(event)
  const { done, ...data } = await readValidatedBody(event, schema.parse)
  const [previous] = await db.select().from(todo).where(eq(todo.id, id))
  if (!previous) notFound('Eintrag')

  const kind = data.kind ?? previous.kind
  const values: Record<string, unknown> = cleanTodo(kind, data)
  if (data.kind && data.kind !== previous.kind) {
    const carryover: Partial<z.infer<typeof todoFields>> = {}
    if (data.person === undefined) carryover.person = previous.person
    if (data.followUpDate === undefined) carryover.followUpDate = previous.followUpDate
    if (data.dueDate === undefined) carryover.dueDate = previous.dueDate
    if (data.horizon === undefined) carryover.horizon = previous.horizon
    Object.assign(values, cleanTodo(kind, carryover))
  }
  if (kind === 'reminder') {
    if (data.horizon === null) throw createError({ statusCode: 400, statusMessage: 'Horizont fehlt' })
    values.horizon ??= previous.horizon ?? 'near'
  }

  if (kind === 'reminder' && values.horizon !== previous.horizon) {
    const [{ max } = { max: null }] = await db.select({ max: sql<number | null>`max(${todo.sortOrder})` })
      .from(todo).where(eq(todo.kind, 'reminder'))
    values.sortOrder = (max ?? -1) + 1
  }

  if (data.taskId !== undefined || data.accountId !== undefined) {
    const taskId = data.taskId !== undefined ? data.taskId : previous.taskId
    const accountId = data.taskId ? null : (data.accountId !== undefined ? data.accountId : previous.accountId)
    Object.assign(values, taskId == null && accountId == null
      ? { taskId: null, accountId: null }
      : await resolveAssignment({ kind: 'work', taskId, accountId }))
  }
  if (done !== undefined) values.doneAt = done ? new Date().toISOString() : null

  const [changed] = await db.update(todo).set(values).where(eq(todo.id, id)).returning()
  return changed!
})
