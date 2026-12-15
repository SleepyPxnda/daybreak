import { and, eq, gte, inArray, isNotNull } from 'drizzle-orm'
import { z } from 'zod'
import { block, calendarSeriesAssignment, templateException } from '../../db/schema'
import { db } from '../../db/client'
import { dateSchema, timeSchema } from '#shared/utils/settings'
import { calendarBlockEdit, seriesBlocksToReassign } from '#shared/utils/calendar'
import { today } from '#shared/utils/time'

const schema = z.object({
  date: dateSchema,
  start: timeSchema,
  end: timeSchema,
  kind: z.enum(['work', 'break']),
  status: z.enum(['planned', 'booked']),
  taskId: z.number().int().positive().nullable(),
  accountId: z.number().int().positive().nullable(),
  note: z.string().trim().max(2000).nullable(),
  calendarAssignmentScope: z.enum(['series', 'occurrence']),
}).partial()

export default defineEventHandler(async (event) => {
  const id = await idFromRoute(event)
  const { calendarAssignmentScope, ...data } = await readValidatedBody(event, schema.parse)
  const [previous] = await db.select().from(block).where(eq(block.id, id))
  if (!previous) notFound('Block')

  const merged = { ...previous, ...data }
  const assignmentChanged = data.kind !== undefined || data.taskId !== undefined || data.accountId !== undefined
  // New task without explicit account: the account comes from the task
  const assignment: { taskId?: number | null, accountId?: number | null } = assignmentChanged
    ? await resolveAssignment({ kind: merged.kind, taskId: merged.taskId, accountId: data.taskId ? null : merged.accountId })
    : {}

  await assertValidRange(merged.date, merged, id)

  // Template occurrence moved to another day: remember the original day as skipped
  const moved = data.date !== undefined && data.date !== previous.date && previous.templateId != null
  const calendarEdit = calendarBlockEdit(previous, { ...merged, ...assignment }, calendarAssignmentScope ?? 'series')

  return db.transaction(async (tx) => {
    if (moved) {
      await tx.insert(templateException).values({ templateId: previous.templateId!, date: previous.date }).onConflictDoNothing()
    }
    if (calendarEdit.seriesUid !== null) {
      const seriesAssignment = { taskId: assignment.taskId ?? null, accountId: assignment.accountId ?? null }
      await tx.insert(calendarSeriesAssignment)
        .values({ uid: calendarEdit.seriesUid, ...seriesAssignment })
        .onConflictDoUpdate({ target: calendarSeriesAssignment.uid, set: seriesAssignment })
      const candidates = await tx.select({
        id: block.id,
        date: block.date,
        kind: block.kind,
        status: block.status,
        calendarKey: block.calendarKey,
        calendarDetached: block.calendarDetached,
        calendarAssignmentOverride: block.calendarAssignmentOverride,
      }).from(block).where(and(gte(block.date, today()), isNotNull(block.calendarKey)))
      const siblingIds = seriesBlocksToReassign(candidates, calendarEdit.seriesUid, today(), id)
      if (siblingIds.length) {
        await tx.update(block).set(seriesAssignment).where(inArray(block.id, siblingIds))
      }
    }
    const [changed] = await tx.update(block).set({
      ...data,
      ...assignment,
      note: data.note === undefined ? undefined : data.note || null,
      templateId: moved ? null : undefined,
      calendarDetached: calendarEdit.detaches ? true : undefined,
      calendarAssignmentOverride: calendarEdit.assignmentOverride,
    }).where(eq(block.id, id)).returning()
    return changed!
  })
})
