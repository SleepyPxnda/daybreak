import type { DayType } from './target'
import { snapToGrid } from './time'

export const MIN_SPAN_DAYS = 3

/** Sorted copy, linear interpolation between the two nearest ranks; median = `percentile(values, 0.5)`. */
export function percentile(values: number[], fraction: number): number {
  const sorted = [...values].sort((a, b) => a - b)
  const index = fraction * (sorted.length - 1)
  const lower = Math.floor(index)
  const upper = Math.ceil(index)
  if (lower === upper) return sorted[lower]!
  return sorted[lower]! + (sorted[upper]! - sorted[lower]!) * (index - lower)
}

export interface SpanStats {
  median: number
  lower: number
  upper: number
}

export interface DaySpanDayInfo {
  date: string
  isWorkday: boolean
  type: DayType
}

export interface DaySpanBlock {
  date: string
  start: number
  end: number
}

export interface DaySpanSummary {
  days: number
  bookedDays: number
  start: SpanStats | null
  end: SpanStats | null
}

function spanStats(values: number[]): SpanStats {
  return {
    median: snapToGrid(percentile(values, 0.5)),
    lower: snapToGrid(percentile(values, 0.25)),
    upper: snapToGrid(percentile(values, 0.75)),
  }
}

/**
 * Typical start and end of the working day over the counting days (weekday among the configured
 * workdays, not a holiday, day type `work`, at least one booked work block).
 * `bookedDays` counts every day with a booked block regardless of type, driving the empty state.
 */
export function summarizeDaySpans(days: DaySpanDayInfo[], blocks: DaySpanBlock[]): DaySpanSummary {
  const startByDate = new Map<string, number>()
  const endByDate = new Map<string, number>()
  for (const block of blocks) {
    const start = startByDate.get(block.date)
    if (start === undefined || block.start < start) startByDate.set(block.date, block.start)
    const end = endByDate.get(block.date)
    if (end === undefined || block.end > end) endByDate.set(block.date, block.end)
  }

  const countingDates = days
    .filter(day => day.isWorkday && day.type === 'work' && startByDate.has(day.date))
    .map(day => day.date)

  const starts = countingDates.map(date => startByDate.get(date)!)
  const ends = countingDates.map(date => endByDate.get(date)!)

  return {
    days: countingDates.length,
    bookedDays: startByDate.size,
    start: countingDates.length >= MIN_SPAN_DAYS ? spanStats(starts) : null,
    end: countingDates.length >= MIN_SPAN_DAYS ? spanStats(ends) : null,
  }
}
