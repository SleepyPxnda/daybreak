import { addMonths, endOfMonth, startOfMonth, subMonths } from 'date-fns'
import type { DayType } from './target'
import type { IsoDate } from './time'
import { snapToGrid, toDate, toIsoDate, weekday } from './time'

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

export const TOP_ACCOUNT_COUNT = 5

export interface AccountMonthEntry {
  month: string
  from: IsoDate
  to: IsoDate
}

export interface AccountSegment {
  key: string
  kind: 'account' | 'other' | 'unassigned'
  accountId: number | null
  name: string
  color: string | null
  minutes: number
  share: number
}

export interface AccountMonthPart {
  segmentKey: string
  minutes: number
  share: number
}

export interface AccountMonthRow {
  month: string
  totalMinutes: number
  parts: AccountMonthPart[]
}

export interface AccountMonthsSummary {
  totalMinutes: number
  segments: AccountSegment[]
  months: AccountMonthRow[]
}

export interface AccountMonthsBlock {
  date: IsoDate
  minutes: number
  accountId: number | null
}

export interface AccountMonthsAccountInfo {
  id: number
  name: string
  color: string | null
  archived: boolean
}

export interface AccountMonthsOptions {
  includeArchived: boolean
  topCount: number
}

/**
 * Calendar months for the "Konten" statistics card: month mode gives the 6 months ending with the
 * month containing `from`; year and custom mode give every month overlapping `[from, to]`, the
 * first and last clipped to the range.
 */
export function accountMonthsRange(mode: 'month' | 'year' | 'custom', from: IsoDate, to: IsoDate): AccountMonthEntry[] {
  if (mode === 'month') {
    const anchor = startOfMonth(toDate(from))
    return Array.from({ length: 6 }, (_, index) => {
      const monthStart = subMonths(anchor, 5 - index)
      const monthEnd = endOfMonth(monthStart)
      return { month: toIsoDate(monthStart).slice(0, 7), from: toIsoDate(monthStart), to: toIsoDate(monthEnd) }
    })
  }

  const months: AccountMonthEntry[] = []
  let cursor = startOfMonth(toDate(from))
  while (toIsoDate(cursor) <= to) {
    const monthStart = toIsoDate(cursor)
    const monthEnd = toIsoDate(endOfMonth(cursor))
    months.push({
      month: monthStart.slice(0, 7),
      from: monthStart > from ? monthStart : from,
      to: monthEnd < to ? monthEnd : to,
    })
    cursor = addMonths(cursor, 1)
  }
  return months
}

/**
 * Share of booked work minutes per account, month by month, for the "Konten" statistics card.
 * The accounts with the most minutes over the whole range (`topCount`) get their own segment; the
 * rest are merged into "Sonstige", blocks without an account into "ohne Konto". Segment order is
 * the same in every month: top accounts by minutes descending, then "Sonstige", then "ohne Konto".
 * `includeArchived: false` drops blocks of archived accounts entirely, including from the top-N pick.
 */
export function summarizeAccountMonths(
  months: AccountMonthEntry[],
  blocks: AccountMonthsBlock[],
  accounts: AccountMonthsAccountInfo[],
  options: AccountMonthsOptions,
): AccountMonthsSummary {
  const archivedIds = new Set(accounts.filter(account => account.archived).map(account => account.id))
  const relevantBlocks = options.includeArchived ? blocks : blocks.filter(block => block.accountId === null || !archivedIds.has(block.accountId))
  const accountById = new Map(accounts.map(account => [account.id, account]))

  const totalByAccount = new Map<number, number>()
  let unassignedTotal = 0
  for (const block of relevantBlocks) {
    if (block.accountId === null) unassignedTotal += block.minutes
    else totalByAccount.set(block.accountId, (totalByAccount.get(block.accountId) ?? 0) + block.minutes)
  }

  const sortedAccounts = [...totalByAccount.entries()].sort(([, minutesA], [, minutesB]) => minutesB - minutesA)
  const topAccounts = sortedAccounts.slice(0, options.topCount)
  const topAccountIds = new Set(topAccounts.map(([id]) => id))
  const otherTotal = sortedAccounts.slice(options.topCount).reduce((sum, [, minutes]) => sum + minutes, 0)

  const segments: AccountSegment[] = topAccounts.map(([accountId, minutes]) => {
    const account = accountById.get(accountId)
    return { key: `account:${accountId}`, kind: 'account', accountId, name: account?.name ?? '', color: account?.color ?? null, minutes, share: 0 }
  })
  if (otherTotal > 0) segments.push({ key: 'other', kind: 'other', accountId: null, name: 'Sonstige', color: null, minutes: otherTotal, share: 0 })
  if (unassignedTotal > 0) segments.push({ key: 'unassigned', kind: 'unassigned', accountId: null, name: 'ohne Konto', color: null, minutes: unassignedTotal, share: 0 })

  const totalMinutes = segments.reduce((sum, segment) => sum + segment.minutes, 0)
  for (const segment of segments) segment.share = totalMinutes > 0 ? segment.minutes / totalMinutes : 0

  function segmentKeyFor(accountId: number | null): string {
    if (accountId === null) return 'unassigned'
    if (topAccountIds.has(accountId)) return `account:${accountId}`
    return 'other'
  }

  const monthRows: AccountMonthRow[] = months.map(({ month, from, to }) => {
    const minutesBySegment = new Map<string, number>()
    for (const block of relevantBlocks) {
      if (block.date < from || block.date > to) continue
      const key = segmentKeyFor(block.accountId)
      minutesBySegment.set(key, (minutesBySegment.get(key) ?? 0) + block.minutes)
    }
    const monthTotal = [...minutesBySegment.values()].reduce((sum, minutes) => sum + minutes, 0)
    const parts = segments.map(segment => ({
      segmentKey: segment.key,
      minutes: minutesBySegment.get(segment.key) ?? 0,
      share: monthTotal > 0 ? (minutesBySegment.get(segment.key) ?? 0) / monthTotal : 0,
    }))
    return { month, totalMinutes: monthTotal, parts }
  })

  return { totalMinutes, segments, months: monthRows }
}
