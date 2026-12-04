import type { DayType } from './target'
import { GRID_MIN, snapToGrid } from './time'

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
  type: DayType
}

export interface WorkLocationBlock {
  date: string
  minutes: number
}

export interface WorkLocationTotal {
  minutes: number
  days: number
  averageDays: number
  averageMinutes: number | null
}

export interface WorkLocationSummary {
  home: WorkLocationTotal
  office: WorkLocationTotal
  unknown: WorkLocationTotal
  bookedMinutes: number
  homeShare: number | null
  officeShare: number | null
  homeDifferenceMinutes: number | null
}

/** A home/office day counts for the average only with a booked block and no half-vacation. */
export const MIN_COMPARISON_DAYS = 3

/**
 * Booked hours split by work location for a range.
 * Shares are of home + office minutes only (`null` when that sum is 0).
 * Days with a location but no bookings count with 0 minutes; "unknown" only counts
 * workdays with bookings but no location. `bookedMinutes` covers every booked block in the range.
 * `averageDays`/`averageMinutes` only count full workdays with that location, a booked block
 * and no half vacation; `homeDifferenceMinutes` is `null` unless both locations reach
 * `MIN_COMPARISON_DAYS` counting days.
 */
export function summarizeWorkLocations(days: WorkLocationDayInfo[], blocks: WorkLocationBlock[]): WorkLocationSummary {
  const minutesByDate = new Map<string, number>()
  for (const block of blocks) minutesByDate.set(block.date, (minutesByDate.get(block.date) ?? 0) + block.minutes)

  const home: WorkLocationTotal = { minutes: 0, days: 0, averageDays: 0, averageMinutes: null }
  const office: WorkLocationTotal = { minutes: 0, days: 0, averageDays: 0, averageMinutes: null }
  const unknown: WorkLocationTotal = { minutes: 0, days: 0, averageDays: 0, averageMinutes: null }

  let homeAverageMinutesSum = 0
  let officeAverageMinutesSum = 0

  for (const day of days) {
    const minutes = minutesByDate.get(day.date) ?? 0
    const countsForAverage = minutes > 0 && day.type !== 'half_vacation'
    if (day.location === 'home') {
      home.minutes += minutes
      home.days += 1
      if (countsForAverage) {
        home.averageDays += 1
        homeAverageMinutesSum += minutes
      }
    } else if (day.location === 'office') {
      office.minutes += minutes
      office.days += 1
      if (countsForAverage) {
        office.averageDays += 1
        officeAverageMinutesSum += minutes
      }
    } else if (day.isWorkday && minutes > 0) {
      unknown.minutes += minutes
      unknown.days += 1
    }
  }

  home.averageMinutes = home.averageDays > 0 ? homeAverageMinutesSum / home.averageDays : null
  office.averageMinutes = office.averageDays > 0 ? officeAverageMinutesSum / office.averageDays : null

  const locatedMinutes = home.minutes + office.minutes
  return {
    home,
    office,
    unknown,
    bookedMinutes: blocks.reduce((sum, block) => sum + block.minutes, 0),
    homeShare: locatedMinutes > 0 ? home.minutes / locatedMinutes : null,
    officeShare: locatedMinutes > 0 ? office.minutes / locatedMinutes : null,
    homeDifferenceMinutes: home.averageDays >= MIN_COMPARISON_DAYS && office.averageDays >= MIN_COMPARISON_DAYS
      ? (home.averageMinutes as number) - (office.averageMinutes as number)
      : null,
  }
}

export interface LocationDifference {
  kind: 'more' | 'less' | 'equal'
  minutes: number
}

/** Rounds the home/office average difference to the 15-minute grid for the comparison sentence. */
export function describeLocationDifference(differenceMinutes: number): LocationDifference {
  if (Math.abs(differenceMinutes) < GRID_MIN) return { kind: 'equal', minutes: snapToGrid(Math.abs(differenceMinutes)) }
  return { kind: differenceMinutes > 0 ? 'more' : 'less', minutes: snapToGrid(Math.abs(differenceMinutes)) }
}
