import { entry } from '../../db/schema'
import { db } from '../../db/client'
import { entryCreateSchema } from '#shared/utils/entries'

export default defineEventHandler(async (event) => {
  const values = await readValidatedBody(event, entryCreateSchema.parse)
  await assertEntryTaskExists(values.taskId)
  const [created] = await db.insert(entry).values(values).returning()
  return created!
})
