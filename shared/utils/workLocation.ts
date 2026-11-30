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

/** Month totals: days with each location in the given range, ignoring days without one. */
export function countWorkLocations(days: { location: WorkLocation | null }[]): Record<WorkLocation, number> {
  return {
    home: days.filter(d => d.location === 'home').length,
    office: days.filter(d => d.location === 'office').length,
  }
}
