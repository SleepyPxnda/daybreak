import { eq } from 'drizzle-orm'
import { entry } from '../../db/schema'
import { db } from '../../db/client'

export default defineEventHandler(async (event) => {
  const id = await idFromRoute(event)
  const [deleted] = await db.delete(entry).where(eq(entry.id, id)).returning()
  return deleted ?? notFound('Eintrag')
})
