export default defineEventHandler(async () => {
  if ((await loadCalendarUrl()) === null) throw createError({ statusCode: 400, statusMessage: 'Keine Kalender-URL hinterlegt' })
  await refreshCalendar()
  return { ...(await loadSettings()), calendarUrlSet: true }
})
