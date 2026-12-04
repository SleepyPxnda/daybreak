import type { DayType } from './target'
import { snapToGrid, weekday } from './time'

export const MIN_SPAN_DAYS = 3

/** Counting day: weekday among the configured workdays, not a holiday, day type `work`, at least one booked block. */
export function isCountingDay(day: { isWorkday: boolean, type: DayType }, hasBookings: boolean): boolean {
  return day.isWorkday && day.type === 'work' && hasBookings
}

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
    .filter(day => isCountingDay(day, startByDate.has(day.date)))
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

export interface WeekdayDayInfo {
  date: string
  isWorkday: boolean
  type: DayType
}

export interface WeekdayBlock {
  date: string
  minutes: number
}

export interface WeekdaySummary {
  weekday: number
  totalMinutes: number
  countingDays: number
  averageMinutes: number | null
}

/**
 * Booked work minutes per ISO weekday over the range. Every configured workday always gets an
 * entry; a non-workday weekday appears only if something was booked on it, with `averageMinutes`
 * `null`. Totals include every day type (half-vacation included); averages only count
 * counting days (`isCountingDay`).
 */
export function summarizeWeekdays(days: WeekdayDayInfo[], blocks: WeekdayBlock[], workdays: number[]): WeekdaySummary[] {
  const minutesByDate = new Map<string, number>()
  for (const block of blocks) {
    minutesByDate.set(block.date, (minutesByDate.get(block.date) ?? 0) + block.minutes)
  }

  const totalByWeekday = new Map<number, number>()
  const countingMinutesByWeekday = new Map<number, number>()
  const countingDaysByWeekday = new Map<number, number>()

  for (const day of days) {
    const dayWeekday = weekday(day.date)
    const minutes = minutesByDate.get(day.date) ?? 0
    if (minutes > 0) totalByWeekday.set(dayWeekday, (totalByWeekday.get(dayWeekday) ?? 0) + minutes)
    if (isCountingDay(day, minutesByDate.has(day.date))) {
      countingMinutesByWeekday.set(dayWeekday, (countingMinutesByWeekday.get(dayWeekday) ?? 0) + minutes)
      countingDaysByWeekday.set(dayWeekday, (countingDaysByWeekday.get(dayWeekday) ?? 0) + 1)
    }
  }

  const relevantWeekdays = new Set([...workdays, ...totalByWeekday.keys()])

  return [...relevantWeekdays]
    .sort((a, b) => a - b)
    .map((dayWeekday) => {
      const totalMinutes = totalByWeekday.get(dayWeekday) ?? 0
      const countingDays = countingDaysByWeekday.get(dayWeekday) ?? 0
      return {
        weekday: dayWeekday,
        totalMinutes,
        countingDays,
        averageMinutes: countingDays > 0 ? countingMinutesByWeekday.get(dayWeekday)! / countingDays : null,
      }
    })
}
