import { describe, expect, it } from 'vitest'
import { allowsWorkLocation, countWorkLocations, nextWorkLocation, summarizeWorkLocations } from '../shared/utils/workLocation'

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
  const day = (date: string, location: 'home' | 'office' | null, isWorkday = true) => ({ date, isWorkday, location })
  const block = (date: string, minutes: number) => ({ date, minutes })

  it('sums minutes and days per location, shares add up to 1 and ignore unknown', () => {
    const days = [day('2026-01-05', 'home'), day('2026-01-06', 'office'), day('2026-01-07', 'home'), day('2026-01-08', null)]
    const blocks = [block('2026-01-05', 240), block('2026-01-06', 120), block('2026-01-07', 60), block('2026-01-08', 90)]
    const summary = summarizeWorkLocations(days, blocks)
    expect(summary.home).toEqual({ minutes: 300, days: 2 })
    expect(summary.office).toEqual({ minutes: 120, days: 1 })
    expect(summary.unknown).toEqual({ minutes: 90, days: 1 })
    expect(summary.homeShare).toBeCloseTo(300 / 420)
    expect(summary.officeShare).toBeCloseTo(120 / 420)
    expect((summary.homeShare ?? 0) + (summary.officeShare ?? 0)).toBeCloseTo(1)
  })

  it('counts "unknown" only for workdays with bookings and no location', () => {
    const days = [day('2026-01-10', null), day('2026-01-11', null, false)]
    const blocks = [block('2026-01-10', 60), block('2026-01-11', 60)]
    const summary = summarizeWorkLocations(days, blocks)
    expect(summary.unknown).toEqual({ minutes: 60, days: 1 })
    expect(summary.bookedMinutes).toBe(120)
  })

  it('excludes planned blocks because the caller only passes booked minutes', () => {
    const days = [day('2026-01-12', 'home')]
    const blocks: ReturnType<typeof block>[] = []
    const summary = summarizeWorkLocations(days, blocks)
    expect(summary.home).toEqual({ minutes: 0, days: 1 })
  })

  it('counts a half-vacation day with location by its booked minutes', () => {
    const days = [day('2026-01-13', 'office')]
    const blocks = [block('2026-01-13', 180)]
    const summary = summarizeWorkLocations(days, blocks)
    expect(summary.office).toEqual({ minutes: 180, days: 1 })
  })

  it('counts a location without bookings as a day with 0 minutes', () => {
    const days = [day('2026-01-14', 'home')]
    const summary = summarizeWorkLocations(days, [])
    expect(summary.home).toEqual({ minutes: 0, days: 1 })
  })

  it('gives zero totals and null shares for empty input', () => {
    const summary = summarizeWorkLocations([], [])
    expect(summary).toEqual({
      home: { minutes: 0, days: 0 },
      office: { minutes: 0, days: 0 },
      unknown: { minutes: 0, days: 0 },
      bookedMinutes: 0,
      homeShare: null,
      officeShare: null,
    })
  })
})
