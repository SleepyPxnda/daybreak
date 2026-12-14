export default defineEventHandler(async () => {
  await refreshCalendar()
  return { ...(await loadSettings()), calendarUrlSet: (await loadCalendarUrl()) !== null }
})
