import { and, eq, gte, inArray, isNotNull, ne } from 'drizzle-orm'
import { z } from 'zod'
import { block, calendarSeriesAssignment, templateException } from '../../db/schema'
import { db } from '../../db/client'
import { dateSchema, timeSchema } from '#shared/utils/settings'
import { calendarSeriesUid } from '#shared/utils/calendar'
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
  // Date, start or end change on a still following calendar block detaches it - the assignment alone does not (AC7)
  const timeChanges = (['date', 'start', 'end'] as const).some(field => data[field] !== undefined && data[field] !== previous[field])
  const detaches = timeChanges && previous.calendarKey != null && !previous.calendarDetached

  // AC10: reassigning a calendar block remembers it for the whole event series unless marked as a single-occurrence override
  const seriesUid = previous.calendarKey != null ? calendarSeriesUid(previous.calendarKey) : null
  const calendarAssignmentChanged = seriesUid !== null && assignmentChanged
    && (assignment.taskId !== previous.taskId || assignment.accountId !== previous.accountId)
  const scope = calendarAssignmentScope ?? 'series'

  return db.transaction(async (tx) => {
    if (moved) {
      await tx.insert(templateException).values({ templateId: previous.templateId!, date: previous.date }).onConflictDoNothing()
    }
    if (calendarAssignmentChanged && scope === 'series') {
      await tx.insert(calendarSeriesAssignment)
        .values({ uid: seriesUid!, taskId: assignment.taskId ?? null, accountId: assignment.accountId ?? null })
        .onConflictDoUpdate({ target: calendarSeriesAssignment.uid, set: { taskId: assignment.taskId ?? null, accountId: assignment.accountId ?? null } })
      const siblings = await tx.select({ id: block.id, calendarKey: block.calendarKey }).from(block).where(and(
        gte(block.date, today()),
        eq(block.status, 'planned'),
        eq(block.calendarDetached, false),
        eq(block.calendarAssignmentOverride, false),
        isNotNull(block.calendarKey),
        ne(block.id, id),
      ))
      const siblingIds = siblings.filter(sibling => calendarSeriesUid(sibling.calendarKey!) === seriesUid).map(sibling => sibling.id)
      if (siblingIds.length) {
        await tx.update(block).set({ taskId: assignment.taskId, accountId: assignment.accountId }).where(inArray(block.id, siblingIds))
      }
    }
    const [changed] = await tx.update(block).set({
      ...data,
      ...assignment,
      note: data.note === undefined ? undefined : data.note || null,
      templateId: moved ? null : undefined,
      calendarDetached: detaches ? true : undefined,
      calendarAssignmentOverride: calendarAssignmentChanged ? scope === 'occurrence' : undefined,
    }).where(eq(block.id, id)).returning()
    return changed!
  })
})
