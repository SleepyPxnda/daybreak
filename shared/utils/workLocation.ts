import type { DayType } from './target'

export const WORK_LOCATIONS = ['home', 'office'] as const

export type WorkLocation = (typeof WORK_LOCATIONS)[number]

/** The one label lookup for work locations. */
export const workLocationLabels: Record<WorkLocation, string> = {
  home: 'Homeoffice',
  office: 'Büro',
}

/** A location combines only with a regular workday or half vacation. */
export function allowsWorkLocation(type: DayType): boolean {
  return type === 'work' || type === 'half_vacation'
}

/** Click the active segment to clear the location, otherwise switch to the clicked one. */
export function nextWorkLocation(current: WorkLocation | null, clicked: WorkLocation): WorkLocation | null {
  return current === clicked ? null : clicked
}

/** Month totals: days with each location in the given range, ignoring days without one. */
export function countWorkLocations(days: { location: WorkLocation | null }[]): Record<WorkLocation, number> {
  return {
    home: days.filter(d => d.location === 'home').length,
    office: days.filter(d => d.location === 'office').length,
  }
}

export interface WorkLocationDayInfo {
  date: string
  isWorkday: boolean
  location: WorkLocation | null
}

export interface WorkLocationBlock {
  date: string
  minutes: number
}

export interface WorkLocationTotal {
  minutes: number
  days: number
}

export interface WorkLocationSummary {
  home: WorkLocationTotal
  office: WorkLocationTotal
  unknown: WorkLocationTotal
  bookedMinutes: number
  homeShare: number | null
  officeShare: number | null
}

/**
 * Booked hours split by work location for a range.
 * Shares are of home + office minutes only (`null` when that sum is 0).
 * Days with a location but no bookings count with 0 minutes; "unknown" only counts
 * workdays with bookings but no location. `bookedMinutes` covers every booked block in the range.
 */
export function summarizeWorkLocations(days: WorkLocationDayInfo[], blocks: WorkLocationBlock[]): WorkLocationSummary {
  const minutesByDate = new Map<string, number>()
  for (const block of blocks) minutesByDate.set(block.date, (minutesByDate.get(block.date) ?? 0) + block.minutes)

  const home: WorkLocationTotal = { minutes: 0, days: 0 }
  const office: WorkLocationTotal = { minutes: 0, days: 0 }
  const unknown: WorkLocationTotal = { minutes: 0, days: 0 }

  for (const day of days) {
    const minutes = minutesByDate.get(day.date) ?? 0
    if (day.location === 'home') {
      home.minutes += minutes
      home.days += 1
    } else if (day.location === 'office') {
      office.minutes += minutes
      office.days += 1
    } else if (day.isWorkday && minutes > 0) {
      unknown.minutes += minutes
      unknown.days += 1
    }
  }

  const locatedMinutes = home.minutes + office.minutes
  return {
    home,
    office,
    unknown,
    bookedMinutes: blocks.reduce((sum, block) => sum + block.minutes, 0),
    homeShare: locatedMinutes > 0 ? home.minutes / locatedMinutes : null,
    officeShare: locatedMinutes > 0 ? office.minutes / locatedMinutes : null,
  }
}
