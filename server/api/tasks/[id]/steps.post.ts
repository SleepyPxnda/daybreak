import { eq, sql } from 'drizzle-orm'
import { task, taskStep } from '../../../db/schema'
import { db } from '../../../db/client'
import { taskStepCreateSchema } from '#shared/utils/taskSteps'

export default defineEventHandler(async (event) => {
  const id = await idFromRoute(event)
  const { text } = await readValidatedBody(event, taskStepCreateSchema.parse)
  const [existing] = await db.select({ id: task.id }).from(task).where(eq(task.id, id))
  if (!existing) notFound('Aufgabe')

  const [{ max } = { max: null }] = await db.select({ max: sql<number | null>`max(${taskStep.sortOrder})` })
    .from(taskStep).where(eq(taskStep.taskId, id))
  const [created] = await db.insert(taskStep).values({ taskId: id, text, sortOrder: (max ?? -1) + 1 }).returning()
  return created!
})
