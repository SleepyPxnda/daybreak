export default defineNitroPlugin(() => {
  refreshCalendar().catch(() => {})
  setInterval(() => { refreshCalendar().catch(() => {}) }, CALENDAR_REFRESH_INTERVAL_MS)
})
