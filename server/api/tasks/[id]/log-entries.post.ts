import { eq } from 'drizzle-orm'
import { task, taskLogEntry } from '../../../db/schema'
import { db } from '../../../db/client'
import { taskLogCreateSchema } from '#shared/utils/taskLog'

export default defineEventHandler(async (event) => {
  const id = await idFromRoute(event)
  const { text, createdAt } = await readValidatedBody(event, taskLogCreateSchema.parse)
  const [existing] = await db.select({ id: task.id }).from(task).where(eq(task.id, id))
  if (!existing) notFound('Aufgabe')

  const [created] = await db.insert(taskLogEntry).values({ taskId: id, text, ...(createdAt ? { createdAt } : {}) }).returning()
  return created!
})
