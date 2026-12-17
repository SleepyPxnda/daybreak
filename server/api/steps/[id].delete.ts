import { eq } from 'drizzle-orm'
import { taskStep } from '../../db/schema'
import { db } from '../../db/client'

export default defineEventHandler(async (event) => {
  const id = await idFromRoute(event)
  const [deleted] = await db.delete(taskStep).where(eq(taskStep.id, id)).returning()
  return deleted ?? notFound('Schritt')
})
