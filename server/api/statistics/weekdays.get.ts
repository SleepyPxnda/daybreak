import { duration } from '#shared/utils/blocks'
import { summarizeWeekdays } from '#shared/utils/statistics'

// Statistics: booked hours per weekday (average and total) for the range
export default defineEventHandler(async (event) => {
  const { from, to } = await getValidatedQuery(event, rangeQuerySchema.parse)

  const blocks = await loadBookedWork(from, to)
  const settings = await loadSettings()
  const days = await loadDayInfos(from, to, settings)

  const minuteBlocks = blocks.map(block => ({ date: block.date, minutes: duration(block) }))

  return {
    bookedMinutes: minuteBlocks.reduce((sum, block) => sum + block.minutes, 0),
    targetPerDayMin: settings.targetPerDayMin,
    weekdays: summarizeWeekdays(
      days.map(day => ({ date: day.date, isWorkday: day.isWorkday, type: day.type })),
      minuteBlocks,
      settings.workdays,
    ),
  }
})
