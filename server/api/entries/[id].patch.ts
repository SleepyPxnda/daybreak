import { eq } from 'drizzle-orm'
import { entry } from '../../db/schema'
import { db } from '../../db/client'
import { entryPatchSchema } from '#shared/utils/entries'

export default defineEventHandler(async (event) => {
  const id = await idFromRoute(event)
  const values = await readValidatedBody(event, entryPatchSchema.parse)
  const [previous] = await db.select().from(entry).where(eq(entry.id, id))
  if (!previous) notFound('Eintrag')
  await assertEntryTaskExists(values.taskId)

  const [changed] = await db.update(entry).set(values).where(eq(entry.id, id)).returning()
  return changed!
})
