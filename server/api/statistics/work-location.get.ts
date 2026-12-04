import { duration } from '#shared/utils/blocks'
import { summarizeWorkLocations } from '#shared/utils/workLocation'

// Statistics: booked hours split by work location for the range
export default defineEventHandler(async (event) => {
  const { from, to } = await getValidatedQuery(event, rangeQuerySchema.parse)

  const blocks = await loadBookedWork(from, to)
  const days = await loadDayInfos(from, to, await loadSettings())

  return summarizeWorkLocations(
    days.map(day => ({ date: day.date, isWorkday: day.isWorkday, location: day.location, type: day.type })),
    blocks.map(block => ({ date: block.date, minutes: duration(block) })),
  )
})
