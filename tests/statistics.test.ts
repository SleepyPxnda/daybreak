import { describe, expect, it } from 'vitest'
import { accountMonthsRange, MIN_SPAN_DAYS, percentile, summarizeAccountMonths, summarizeDaySpans, summarizeWeekdays } from '../shared/utils/statistics'
import type { DayType } from '../shared/utils/target'

describe('percentile', () => {
  it('returns the median of an odd-length array', () => {
    expect(percentile([1, 3, 2], 0.5)).toBe(2)
  })

  it('interpolates the median of an even-length array', () => {
    expect(percentile([1, 2, 3, 4], 0.5)).toBe(2.5)
  })

  it('interpolates between ranks for other fractions', () => {
    expect(percentile([1, 2, 3, 4, 5], 0.25)).toBe(2)
    expect(percentile([1, 2, 3, 4, 5], 0.75)).toBe(4)
  })

  it('returns the single value for a one-element array', () => {
    expect(percentile([42], 0.5)).toBe(42)
  })

  it('does not depend on the input order', () => {
    expect(percentile([5, 1, 4, 2, 3], 0.5)).toBe(3)
  })
})

describe('summarizeDaySpans', () => {
  const day = (date: string, isWorkday = true, type: DayType = 'work') => ({ date, isWorkday, type })
  const block = (date: string, start: number, end: number) => ({ date, start, end })

  it('uses the first and last block of a day as start and end, even with a gap', () => {
    const days = [day('2026-01-05'), day('2026-01-06'), day('2026-01-07')]
    const blocks = [
      block('2026-01-05', 540, 720),
      block('2026-01-06', 540, 600),
      block('2026-01-06', 660, 1020),
      block('2026-01-07', 540, 720),
    ]
    const summary = summarizeDaySpans(days, blocks)
    expect(summary.start!.median).toBe(540)
    expect(summary.end!.median).toBe(720)
  })

  it('excludes weekends, holidays, vacation, half-vacation, sick and flex days even with bookings', () => {
    const days = [
      day('2026-01-05', true, 'work'),
      day('2026-01-06', false),
      day('2026-01-07', false),
      day('2026-01-08', true, 'vacation'),
      day('2026-01-09', true, 'half_vacation'),
      day('2026-01-12', true, 'sick'),
      day('2026-01-13', true, 'flex_day'),
    ]
    const blocks = [
      block('2026-01-05', 540, 1020),
      block('2026-01-06', 540, 1020),
      block('2026-01-07', 540, 1020),
      block('2026-01-08', 540, 1020),
      block('2026-01-09', 540, 1020),
      block('2026-01-12', 540, 1020),
      block('2026-01-13', 540, 1020),
    ]
    const summary = summarizeDaySpans(days, blocks)
    expect(summary.days).toBe(1)
    expect(summary.bookedDays).toBe(7)
  })

  it('computes median and 25/75 percentiles over the counting days, snapped to the grid', () => {
    const days = [day('2026-01-05'), day('2026-01-06'), day('2026-01-07'), day('2026-01-08'), day('2026-01-09')]
    const blocks = [
      block('2026-01-05', 480, 1000),
      block('2026-01-06', 495, 1000),
      block('2026-01-07', 510, 1000),
      block('2026-01-08', 525, 1000),
      block('2026-01-09', 540, 1000),
    ]
    const summary = summarizeDaySpans(days, blocks)
    expect(summary.start!.median).toBe(510)
    expect(summary.start!.lower).toBe(495)
    expect(summary.start!.upper).toBe(525)
    expect(summary.start!.median % 15).toBe(0)
    expect(summary.start!.lower % 15).toBe(0)
    expect(summary.start!.upper % 15).toBe(0)
  })

  it('lets an outlier late end move the median less than it would move the mean', () => {
    const days = [day('2026-01-05'), day('2026-01-06'), day('2026-01-07'), day('2026-01-08'), day('2026-01-09')]
    const blocks = [
      block('2026-01-05', 540, 1020),
      block('2026-01-06', 540, 1020),
      block('2026-01-07', 540, 1020),
      block('2026-01-08', 540, 1020),
      block('2026-01-09', 540, 1320),
    ]
    const summary = summarizeDaySpans(days, blocks)
    const mean = (1020 * 4 + 1320) / 5
    expect(summary.end!.median).toBe(1020)
    expect(summary.end!.median).toBeLessThan(mean)
  })

  it('leaves start and end null below MIN_SPAN_DAYS counting days, set once that threshold is reached', () => {
    const twoDays = [day('2026-01-05'), day('2026-01-06')]
    const twoBlocks = [block('2026-01-05', 540, 1020), block('2026-01-06', 540, 1020)]
    const belowThreshold = summarizeDaySpans(twoDays, twoBlocks)
    expect(belowThreshold.days).toBe(2)
    expect(belowThreshold.days).toBeLessThan(MIN_SPAN_DAYS)
    expect(belowThreshold.start).toBe(null)
    expect(belowThreshold.end).toBe(null)

    const threeDays = [...twoDays, day('2026-01-07')]
    const threeBlocks = [...twoBlocks, block('2026-01-07', 540, 1020)]
    const atThreshold = summarizeDaySpans(threeDays, threeBlocks)
    expect(atThreshold.days).toBe(3)
    expect(atThreshold.start).not.toBe(null)
    expect(atThreshold.end).not.toBe(null)
  })

  it('reports zero bookedDays for a range with no blocks', () => {
    const days = [day('2026-01-05'), day('2026-01-06')]
    const summary = summarizeDaySpans(days, [])
    expect(summary.bookedDays).toBe(0)
    expect(summary.days).toBe(0)
    expect(summary.start).toBe(null)
    expect(summary.end).toBe(null)
  })
})

describe('summarizeWeekdays', () => {
  const day = (date: string, isWorkday = true, type: DayType = 'work') => ({ date, isWorkday, type })
  const block = (date: string, minutes: number) => ({ date, minutes })

  it('always includes the configured workdays, sorted, even without bookings', () => {
    const days = [day('2026-01-05'), day('2026-01-06'), day('2026-01-07'), day('2026-01-08'), day('2026-01-09')]
    const result = summarizeWeekdays(days, [], [1, 2, 3, 4, 5])
    expect(result.map(entry => entry.weekday)).toEqual([1, 2, 3, 4, 5])
    for (const entry of result) {
      expect(entry.totalMinutes).toBe(0)
      expect(entry.countingDays).toBe(0)
      expect(entry.averageMinutes).toBe(null)
    }
  })

  it('adds Saturday and Sunday only when something is booked, with averageMinutes null', () => {
    // 2026-01-10 is a Saturday, 2026-01-11 a Sunday
    const days = [day('2026-01-05'), day('2026-01-10', false), day('2026-01-11', false)]
    const blocks = [block('2026-01-10', 120)]
    const result = summarizeWeekdays(days, blocks, [1, 2, 3, 4, 5])
    const weekdays = result.map(entry => entry.weekday)
    expect(weekdays).toContain(6)
    expect(weekdays).not.toContain(7)
    const saturday = result.find(entry => entry.weekday === 6)!
    expect(saturday.totalMinutes).toBe(120)
    expect(saturday.averageMinutes).toBe(null)
  })

  it('excludes holidays, vacation, half-vacation, sick and flex days from the average', () => {
    const days = [
      day('2026-01-05', true, 'work'),
      day('2026-01-12', true, 'vacation'),
      day('2026-01-19', true, 'half_vacation'),
      day('2026-01-26', true, 'sick'),
      day('2026-02-02', true, 'flex_day'),
      day('2026-04-06', false, 'work'),
    ]
    const blocks = [
      block('2026-01-05', 480),
      block('2026-01-12', 60),
      block('2026-01-19', 240),
      block('2026-01-26', 30),
      block('2026-02-02', 90),
      block('2026-04-06', 120),
    ]
    const result = summarizeWeekdays(days, blocks, [1])
    const monday = result.find(entry => entry.weekday === 1)!
    expect(monday.countingDays).toBe(1)
    expect(monday.averageMinutes).toBe(480)
    expect(monday.totalMinutes).toBe(1020)
  })

  it('shows null average for a weekday without counting days even with other day types', () => {
    const days = [day('2026-01-12', true, 'vacation')]
    const blocks = [block('2026-01-12', 60)]
    const result = summarizeWeekdays(days, blocks, [1])
    const monday = result.find(entry => entry.weekday === 1)!
    expect(monday.averageMinutes).toBe(null)
  })

  it('counts a half-vacation day\'s bookings in the total', () => {
    const days = [day('2026-01-19', true, 'half_vacation')]
    const blocks = [block('2026-01-19', 240)]
    const result = summarizeWeekdays(days, blocks, [1])
    const monday = result.find(entry => entry.weekday === 1)!
    expect(monday.totalMinutes).toBe(240)
    expect(monday.countingDays).toBe(0)
  })

  it('counts counting days correctly across several weeks', () => {
    const days = [
      day('2026-01-05', true, 'work'),
      day('2026-01-12', true, 'work'),
      day('2026-01-19', true, 'work'),
    ]
    const blocks = [block('2026-01-05', 480), block('2026-01-12', 450), block('2026-01-19', 510)]
    const result = summarizeWeekdays(days, blocks, [1])
    const monday = result.find(entry => entry.weekday === 1)!
    expect(monday.countingDays).toBe(3)
    expect(monday.totalMinutes).toBe(1440)
    expect(monday.averageMinutes).toBe(480)
  })
})

describe('accountMonthsRange', () => {
  it('gives 6 months ending with the chosen month in month mode, across a year boundary', () => {
    const months = accountMonthsRange('month', '2026-02-01', '2026-02-28')
    expect(months.map(m => m.month)).toEqual(['2025-09', '2025-10', '2025-11', '2025-12', '2026-01', '2026-02'])
    expect(months[0]).toEqual({ month: '2025-09', from: '2025-09-01', to: '2025-09-30' })
    expect(months.at(-1)).toEqual({ month: '2026-02', from: '2026-02-01', to: '2026-02-28' })
  })

  it('gives 12 months in year mode', () => {
    const months = accountMonthsRange('year', '2026-01-01', '2026-12-31')
    expect(months).toHaveLength(12)
    expect(months[0]).toEqual({ month: '2026-01', from: '2026-01-01', to: '2026-01-31' })
    expect(months.at(-1)).toEqual({ month: '2026-12', from: '2026-12-01', to: '2026-12-31' })
  })

  it('clips the first and last month to a custom range', () => {
    const months = accountMonthsRange('custom', '2026-03-15', '2026-05-10')
    expect(months.map(m => m.month)).toEqual(['2026-03', '2026-04', '2026-05'])
    expect(months[0]).toEqual({ month: '2026-03', from: '2026-03-15', to: '2026-03-31' })
    expect(months[1]).toEqual({ month: '2026-04', from: '2026-04-01', to: '2026-04-30' })
    expect(months[2]).toEqual({ month: '2026-05', from: '2026-05-01', to: '2026-05-10' })
  })
})

describe('summarizeAccountMonths', () => {
  const months = [
    { month: '2026-01', from: '2026-01-01', to: '2026-01-31' },
    { month: '2026-02', from: '2026-02-01', to: '2026-02-28' },
  ]
  const accountInfo = (id: number, archived = false) => ({ id, name: `Konto ${id}`, color: 'lavender', archived })
  const block = (date: string, minutes: number, accountId: number | null) => ({ date, minutes, accountId })

  it('shares per month sum to 1 including "ohne Konto"', () => {
    const blocks = [
      block('2026-01-10', 60, 1),
      block('2026-01-10', 30, null),
      block('2026-01-10', 90, 2),
    ]
    const accounts = [accountInfo(1), accountInfo(2)]
    const summary = summarizeAccountMonths(months, blocks, accounts, { includeArchived: true, topCount: 5 })
    const january = summary.months.find(m => m.month === '2026-01')!
    const sum = january.parts.reduce((s, p) => s + p.share, 0)
    expect(sum).toBeCloseTo(1)
    expect(january.totalMinutes).toBe(180)
  })

  it('keeps the 5 accounts with the most range minutes as their own segment, merges the rest into "Sonstige"', () => {
    const blocks = Array.from({ length: 6 }, (_, i) => block('2026-01-10', (6 - i) * 10, i + 1))
    const accounts = Array.from({ length: 6 }, (_, i) => accountInfo(i + 1))
    const summary = summarizeAccountMonths(months, blocks, accounts, { includeArchived: true, topCount: 5 })
    const accountSegments = summary.segments.filter(s => s.kind === 'account')
    expect(accountSegments).toHaveLength(5)
    expect(accountSegments.map(s => s.accountId)).toEqual([1, 2, 3, 4, 5])
    const other = summary.segments.find(s => s.kind === 'other')!
    expect(other.minutes).toBe(10)
    expect(summary.segments.map(s => s.key)).toEqual(['account:1', 'account:2', 'account:3', 'account:4', 'account:5', 'other'])
  })

  it('reports legend totals and shares over the whole range', () => {
    const blocks = [block('2026-01-10', 60, 1), block('2026-02-10', 60, 1)]
    const accounts = [accountInfo(1)]
    const summary = summarizeAccountMonths(months, blocks, accounts, { includeArchived: true, topCount: 5 })
    const segment = summary.segments.find(s => s.accountId === 1)!
    expect(segment.minutes).toBe(120)
    expect(segment.share).toBe(1)
  })

  it('drops archived accounts from parts, totals, shares and the top 5 when includeArchived is false', () => {
    const blocks = [block('2026-01-10', 60, 1), block('2026-01-10', 40, 2)]
    const accounts = [accountInfo(1, true), accountInfo(2)]
    const excluded = summarizeAccountMonths(months, blocks, accounts, { includeArchived: false, topCount: 5 })
    expect(excluded.segments.map(s => s.accountId)).toEqual([2])
    expect(excluded.totalMinutes).toBe(40)
    const january = excluded.months.find(m => m.month === '2026-01')!
    expect(january.totalMinutes).toBe(40)

    const included = summarizeAccountMonths(months, blocks, accounts, { includeArchived: true, topCount: 5 })
    expect(included.segments.map(s => s.accountId)).toEqual([1, 2])
    expect(included.totalMinutes).toBe(100)
  })

  it('gives empty months a total of 0 and no parts with minutes', () => {
    const blocks = [block('2026-01-10', 60, 1)]
    const accounts = [accountInfo(1)]
    const summary = summarizeAccountMonths(months, blocks, accounts, { includeArchived: true, topCount: 5 })
    const february = summary.months.find(m => m.month === '2026-02')!
    expect(february.totalMinutes).toBe(0)
    expect(february.parts.every(p => p.minutes === 0)).toBe(true)
  })
})
