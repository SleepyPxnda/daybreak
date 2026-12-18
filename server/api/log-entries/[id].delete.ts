import { eq } from 'drizzle-orm'
import { taskLogEntry } from '../../db/schema'
import { db } from '../../db/client'

export default defineEventHandler(async (event) => {
  const id = await idFromRoute(event)
  const [deleted] = await db.delete(taskLogEntry).where(eq(taskLogEntry.id, id)).returning()
  return deleted ?? notFound('Verlaufseintrag')
})
