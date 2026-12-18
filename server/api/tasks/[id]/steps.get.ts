import { asc, eq } from 'drizzle-orm'
import { taskStep } from '../../../db/schema'
import { db } from '../../../db/client'

export default defineEventHandler(async (event) => {
  const id = await idFromRoute(event)
  return db.select().from(taskStep).where(eq(taskStep.taskId, id)).orderBy(asc(taskStep.sortOrder), asc(taskStep.id))
})
