import { z } from 'zod'
import { settingsSchema } from '#shared/utils/settings'

const CALENDAR_URL_PATTERN = /^(https:\/\/|webcal:\/\/)\S+$/i

const schema = settingsSchema.omit({ calendarFetchedAt: true, calendarEventCount: true, calendarSkippedCount: true, calendarError: true }).partial()
  .extend({ calendarUrl: z.string().trim().regex(CALENDAR_URL_PATTERN, 'Kalender-URL muss mit https:// oder webcal:// beginnen').nullable().optional() })
  .refine(e => e.timelineFrom === undefined || e.timelineTo === undefined || e.timelineFrom < e.timelineTo, 'Timeline: Beginn vor Ende')

export default defineEventHandler(async (event) => {
  const { calendarUrl, ...part } = await readValidatedBody(event, schema.parse)
  const urlSetAfterSave = calendarUrl === undefined ? (await loadCalendarUrl()) !== null : calendarUrl !== null
  const accountIdAfterSave = part.calendarAccountId === undefined ? (await loadSettings()).calendarAccountId : part.calendarAccountId
  if (urlSetAfterSave && accountIdAfterSave === null) throw createError({ statusCode: 400, statusMessage: 'Konto für Termine fehlt' })
  if (part.calendarAccountId != null) await resolveAssignment({ kind: 'work', taskId: null, accountId: part.calendarAccountId })
  if (calendarUrl !== undefined) {
    await saveCalendarUrl(calendarUrl)
    if (calendarUrl === null) await removeCalendarBlocks()
  }
  await saveSettings(part)
  if (calendarUrl) await refreshCalendar()
  return { ...(await loadSettings()), calendarUrlSet: (await loadCalendarUrl()) !== null }
})
