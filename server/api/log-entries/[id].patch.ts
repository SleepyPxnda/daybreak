import { eq } from 'drizzle-orm'
import { taskLogEntry } from '../../db/schema'
import { db } from '../../db/client'
import { taskLogPatchSchema } from '#shared/utils/taskLog'

export default defineEventHandler(async (event) => {
  const id = await idFromRoute(event)
  const { text } = await readValidatedBody(event, taskLogPatchSchema.parse)
  const [previous] = await db.select().from(taskLogEntry).where(eq(taskLogEntry.id, id))
  if (!previous) notFound('Verlaufseintrag')

  const [changed] = await db.update(taskLogEntry).set({ text }).where(eq(taskLogEntry.id, id)).returning()
  return changed!
})
