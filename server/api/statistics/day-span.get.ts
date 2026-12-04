import { summarizeDaySpans } from '#shared/utils/statistics'

// Statistics: typical start and end of the working day for the range
export default defineEventHandler(async (event) => {
  const { from, to } = await getValidatedQuery(event, rangeQuerySchema.parse)

  const blocks = await loadBookedWork(from, to)
  const days = await loadDayInfos(from, to, await loadSettings())

  return summarizeDaySpans(
    days.map(day => ({ date: day.date, isWorkday: day.isWorkday, type: day.type })),
    blocks.map(block => ({ date: block.date, start: block.start, end: block.end })),
  )
})
