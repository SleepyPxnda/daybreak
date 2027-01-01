import { and, eq } from 'drizzle-orm'
import { block, calendarException, template, templateException } from '../../db/schema'
import { db } from '../../db/client'
import { blockRestoreSchema } from '#shared/utils/blockRestore'

export default defineEventHandler(async (event) => {
  const { templateId, ...data } = await readValidatedBody(event, blockRestoreSchema.parse)
  return db.transaction(async (tx) => {
    await assertValidRange(data.date, data, undefined, tx)
    const assignment = await resolveAssignment(data, tx)
    const [existingTemplate] = templateId === null
      ? []
      : await tx.select({ id: template.id }).from(template).where(eq(template.id, templateId))
    if (existingTemplate) {
      await tx.delete(templateException).where(and(eq(templateException.templateId, existingTemplate.id), eq(templateException.date, data.date)))
    }
    if (data.calendarKey !== null) {
      await tx.delete(calendarException).where(eq(calendarException.key, data.calendarKey))
    }
    const [restored] = await tx.insert(block).values({ ...data, ...assignment, templateId: existingTemplate?.id ?? null }).returning()
    return restored
  })
})
