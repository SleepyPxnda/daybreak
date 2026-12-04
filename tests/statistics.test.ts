import { describe, expect, it } from 'vitest'
import { MIN_SPAN_DAYS, percentile, summarizeDaySpans } from '../shared/utils/statistics'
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
