import { describe, expect, it } from 'vitest'
import { allowsWorkLocation, countWorkLocations } from '../shared/utils/workLocation'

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
