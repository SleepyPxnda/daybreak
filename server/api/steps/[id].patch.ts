import { eq } from 'drizzle-orm'
import { taskStep } from '../../db/schema'
import { db } from '../../db/client'
import { taskStepPatchSchema } from '#shared/utils/taskSteps'

export default defineEventHandler(async (event) => {
  const id = await idFromRoute(event)
  const { text, done, comment } = await readValidatedBody(event, taskStepPatchSchema.parse)
  const [previous] = await db.select().from(taskStep).where(eq(taskStep.id, id))
  if (!previous) notFound('Schritt')

  const values: Record<string, unknown> = {}
  if (text !== undefined) values.text = text
  if (comment !== undefined) values.comment = comment
  if (done !== undefined) values.doneAt = done ? new Date().toISOString() : null

  const [changed] = await db.update(taskStep).set(values).where(eq(taskStep.id, id)).returning()
  return changed!
})
