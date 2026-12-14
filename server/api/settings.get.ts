export default defineEventHandler(async () => {
  const settings = await loadSettings()
  return { ...settings, calendarUrlSet: (await loadCalendarUrl()) !== null }
})
