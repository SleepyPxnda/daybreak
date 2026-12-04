import { describe, expect, it } from 'vitest'
import { allowsWorkLocation, countWorkLocations, describeLocationDifference, nextWorkLocation, summarizeWorkLocations } from '../shared/utils/workLocation'

describe('nextWorkLocation', () => {
  it('turns on a location when none is set', () => {
    expect(nextWorkLocation(null, 'home')).toBe('home')
  })

  it('switches from one location to the other', () => {
    expect(nextWorkLocation('home', 'office')).toBe('office')
  })

  it('clears the location when clicking the active segment', () => {
    expect(nextWorkLocation('home', 'home')).toBe(null)
    expect(nextWorkLocation('office', 'office')).toBe(null)
  })
})

describe('allowsWorkLocation', () => {
  it('allows a regular workday and half vacation', () => {
    expect(allowsWorkLocation('work')).toBe(true)
    expect(allowsWorkLocation('half_vacation')).toBe(true)
  })

  it('rejects a full-day absence', () => {
    expect(allowsWorkLocation('vacation')).toBe(false)
    expect(allowsWorkLocation('sick')).toBe(false)
    expect(allowsWorkLocation('flex_day')).toBe(false)
  })
})

describe('countWorkLocations', () => {
  it('counts home and office separately and ignores null', () => {
    const days = [{ location: 'home' as const }, { location: 'office' as const }, { location: 'home' as const }, { location: null }]
    expect(countWorkLocations(days)).toEqual({ home: 2, office: 1 })
  })

  it('gives 0 and 0 for a range without locations', () => {
    expect(countWorkLocations([{ location: null }, { location: null }])).toEqual({ home: 0, office: 0 })
  })
})

describe('summarizeWorkLocations', () => {
  const day = (date: string, location: 'home' | 'office' | null, isWorkday = true, type: 'work' | 'half_vacation' = 'work') => ({ date, isWorkday, location, type })
  const block = (date: string, minutes: number) => ({ date, minutes })

  it('sums minutes and days per location, shares add up to 1 and ignore unknown', () => {
    const days = [day('2026-01-05', 'home'), day('2026-01-06', 'office'), day('2026-01-07', 'home'), day('2026-01-08', null)]
    const blocks = [block('2026-01-05', 240), block('2026-01-06', 120), block('2026-01-07', 60), block('2026-01-08', 90)]
    const summary = summarizeWorkLocations(days, blocks)
    expect(summary.home.minutes).toBe(300)
    expect(summary.home.days).toBe(2)
    expect(summary.office.minutes).toBe(120)
    expect(summary.office.days).toBe(1)
    expect(summary.unknown.minutes).toBe(90)
    expect(summary.unknown.days).toBe(1)
    expect(summary.homeShare).toBeCloseTo(300 / 420)
    expect(summary.officeShare).toBeCloseTo(120 / 420)
    expect((summary.homeShare ?? 0) + (summary.officeShare ?? 0)).toBeCloseTo(1)
  })

  it('counts "unknown" only for workdays with bookings and no location', () => {
    const days = [day('2026-01-10', null), day('2026-01-11', null, false)]
    const blocks = [block('2026-01-10', 60), block('2026-01-11', 60)]
    const summary = summarizeWorkLocations(days, blocks)
    expect(summary.unknown.minutes).toBe(60)
    expect(summary.unknown.days).toBe(1)
    expect(summary.bookedMinutes).toBe(120)
  })

  it('excludes planned blocks because the caller only passes booked minutes', () => {
    const days = [day('2026-01-12', 'home')]
    const blocks: ReturnType<typeof block>[] = []
    const summary = summarizeWorkLocations(days, blocks)
    expect(summary.home.minutes).toBe(0)
    expect(summary.home.days).toBe(1)
  })

  it('counts a half-vacation day with location by its booked minutes but not in the average', () => {
    const days = [day('2026-01-13', 'office', true, 'half_vacation')]
    const blocks = [block('2026-01-13', 180)]
    const summary = summarizeWorkLocations(days, blocks)
    expect(summary.office.minutes).toBe(180)
    expect(summary.office.days).toBe(1)
    expect(summary.office.averageDays).toBe(0)
    expect(summary.office.averageMinutes).toBe(null)
  })

  it('counts a location without bookings as a day with 0 minutes but not in the average', () => {
    const days = [day('2026-01-14', 'home')]
    const summary = summarizeWorkLocations(days, [])
    expect(summary.home.minutes).toBe(0)
    expect(summary.home.days).toBe(1)
    expect(summary.home.averageDays).toBe(0)
    expect(summary.home.averageMinutes).toBe(null)
  })

  it('gives zero totals and null shares for empty input', () => {
    const summary = summarizeWorkLocations([], [])
    expect(summary).toEqual({
      home: { minutes: 0, days: 0, averageDays: 0, averageMinutes: null },
      office: { minutes: 0, days: 0, averageDays: 0, averageMinutes: null },
      unknown: { minutes: 0, days: 0, averageDays: 0, averageMinutes: null },
      bookedMinutes: 0,
      homeShare: null,
      officeShare: null,
      homeDifferenceMinutes: null,
    })
  })

  it('averages only count located days with bookings, excluding half-vacation and no-booking days', () => {
    const days = [
      day('2026-01-05', 'home'),
      day('2026-01-06', 'home'),
      day('2026-01-07', 'home', true, 'half_vacation'),
      day('2026-01-08', 'home'),
    ]
    const blocks = [block('2026-01-05', 480), block('2026-01-06', 420), block('2026-01-07', 240)]
    const summary = summarizeWorkLocations(days, blocks)
    expect(summary.home.averageDays).toBe(2)
    expect(summary.home.averageMinutes).toBeCloseTo((480 + 420) / 2)
  })

  it('sets homeDifferenceMinutes only when both locations reach MIN_COMPARISON_DAYS', () => {
    const fewDays = [day('2026-01-05', 'home'), day('2026-01-06', 'office')]
    const fewBlocks = [block('2026-01-05', 480), block('2026-01-06', 420)]
    expect(summarizeWorkLocations(fewDays, fewBlocks).homeDifferenceMinutes).toBe(null)

    const days = [
      day('2026-01-05', 'home'), day('2026-01-06', 'home'), day('2026-01-07', 'home'),
      day('2026-01-08', 'office'), day('2026-01-09', 'office'), day('2026-01-12', 'office'),
    ]
    const blocks = [
      block('2026-01-05', 480), block('2026-01-06', 480), block('2026-01-07', 480),
      block('2026-01-08', 420), block('2026-01-09', 420), block('2026-01-12', 420),
    ]
    const summary = summarizeWorkLocations(days, blocks)
    expect(summary.home.averageDays).toBe(3)
    expect(summary.office.averageDays).toBe(3)
    expect(summary.homeDifferenceMinutes).toBeCloseTo(60)
  })
})

describe('describeLocationDifference', () => {
  it('reports "more" for a positive difference, rounded to the 15-minute grid', () => {
    expect(describeLocationDifference(50)).toEqual({ kind: 'more', minutes: 45 })
  })

  it('reports "less" for a negative difference, rounded to the 15-minute grid', () => {
    expect(describeLocationDifference(-50)).toEqual({ kind: 'less', minutes: 45 })
  })

  it('reports "equal" when the absolute difference is under 15 minutes', () => {
    expect(describeLocationDifference(10)).toEqual({ kind: 'equal', minutes: 15 })
    expect(describeLocationDifference(-14)).toEqual({ kind: 'equal', minutes: 15 })
  })

  it('does not report "equal" at exactly 15 minutes', () => {
    expect(describeLocationDifference(15)).toEqual({ kind: 'more', minutes: 15 })
    expect(describeLocationDifference(-15)).toEqual({ kind: 'less', minutes: 15 })
  })
})
