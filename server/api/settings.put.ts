import { z } from 'zod'
import { settingsSchema } from '#shared/utils/settings'

const CALENDAR_URL_PATTERN = /^(https:\/\/|webcal:\/\/)\S+$/i

const schema = settingsSchema.partial()
  .extend({ calendarUrl: z.string().trim().regex(CALENDAR_URL_PATTERN, 'Kalender-URL muss mit https:// oder webcal:// beginnen').nullable().optional() })
  .refine(e => e.timelineFrom === undefined || e.timelineTo === undefined || e.timelineFrom < e.timelineTo, 'Timeline: Beginn vor Ende')

export default defineEventHandler(async (event) => {
  const { calendarUrl, ...part } = await readValidatedBody(event, schema.parse)
  if (calendarUrl) {
    const resolvedAccountId = part.calendarAccountId ?? (await loadSettings()).calendarAccountId
    if (!resolvedAccountId) throw createError({ statusCode: 400, statusMessage: 'Konto für Termine fehlt' })
  }
  if (calendarUrl !== undefined) {
    await saveCalendarUrl(calendarUrl)
    if (calendarUrl === null) await removeCalendarBlocks()
  }
  const settings = await saveSettings(part)
  return { ...settings, calendarUrlSet: (await loadCalendarUrl()) !== null }
})
