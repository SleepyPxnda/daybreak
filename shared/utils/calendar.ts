import ICAL from 'ical.js'
import type { BlockStatus, TimeRange } from './blocks'
import { overlaps } from './blocks'
import type { IsoDate } from './time'
import { GRID_MIN, DAY_MIN, addDays } from './time'
import { normalizeForComparison } from './text'

/** How far into the future calendar events are materialized at most (same horizon as templates). */
export const CALENDAR_HORIZON_DAYS = 14

/** Maximum occurrences expanded per event - guards against unbounded recurring rules. */
const MAX_OCCURRENCES_PER_EVENT = 5000

export interface CalendarOccurrence {
  /** `UID|RECURRENCE-ID` (or `UID|DTSTART` for a non-recurring event) - identifies one occurrence across fetches */
  key: string
  date: IsoDate
  start: number
  end: number
  title: string
}

function roundToGrid(minutes: number): number {
  return Math.round(minutes / GRID_MIN) * GRID_MIN
}

/** Calendar date and minutes-since-midnight of a JS Date, read in `timeZone`. */
function zonedDateAndMinutes(date: Date, timeZone: string): { date: IsoDate, minutes: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const lookup = Object.fromEntries(parts.map(part => [part.type, part.value]))
  return {
    date: `${lookup.year}-${lookup.month}-${lookup.day}`,
    minutes: Number(lookup.hour) * 60 + Number(lookup.minute),
  }
}

/**
 * Expands every VEVENT of an ICS calendar (including recurrence, EXDATE and moved
 * RECURRENCE-ID occurrences) into plain occurrences in `[from, to]` (both inclusive),
 * converted to `timeZone`. Cancelled and all-day occurrences are skipped; occurrences
 * spanning midnight are cut at the day end. Pure - parses only, writes nothing.
 */
export function expandEvents(icsText: string, from: IsoDate, to: IsoDate, timeZone: string): CalendarOccurrence[] {
  const component = new ICAL.Component(ICAL.parse(icsText))
  for (const vtimezone of component.getAllSubcomponents('vtimezone')) {
    ICAL.TimezoneService.register(vtimezone)
  }

  const result: CalendarOccurrence[] = []
  for (const vevent of component.getAllSubcomponents('vevent')) {
    if (vevent.hasProperty('recurrence-id')) continue // handled as an exception of its master below
    const event = new ICAL.Event(vevent)
    const iterator = event.iterator()
    let next: ICAL.Time | null
    let guard = 0
    while ((next = iterator.next()) && guard++ < MAX_OCCURRENCES_PER_EVENT) {
      const details = event.getOccurrenceDetails(next)
      const zoned = zonedDateAndMinutes(details.startDate.toJSDate(), timeZone)
      if (zoned.date > to) break
      if (zoned.date < from) continue
      if (details.startDate.isDate) continue // all-day
      if (details.item.component.getFirstPropertyValue('status') === 'CANCELLED') continue

      const start = roundToGrid(zoned.minutes)
      const durationMin = (details.endDate.toUnixTime() - details.startDate.toUnixTime()) / 60
      let end = roundToGrid(Math.min(zoned.minutes + durationMin, DAY_MIN))
      if (end - start < GRID_MIN) end = Math.min(start + GRID_MIN, DAY_MIN)
      if (end <= start) continue

      result.push({
        key: `${event.uid}|${details.recurrenceId.toString()}`,
        date: zoned.date,
        start,
        end,
        title: details.item.summary ?? '',
      })
    }
  }
  return result
}

/** If a word of the title equals an alias of an active account (case-insensitive), it is the match. */
export function resolveCalendarAccount<T extends { id: number, aliases: string[], status: 'active' | 'archived' }>(
  title: string,
  accounts: T[],
  defaultAccountId: number,
): number {
  const words = new Set(title.split(/\s+/).map(normalizeForComparison))
  const active = accounts.filter(account => account.status === 'active')
  const hit = active.find(account => account.aliases.some(alias => words.has(normalizeForComparison(alias))))
  return hit?.id ?? defaultAccountId
}

export interface CalendarExistingBlock extends TimeRange {
  id: number
  date: IsoDate
  calendarKey?: string | null
  calendarDetached: boolean
  status: BlockStatus
  note?: string | null
}

export interface PlaceCalendarEventsInput {
  events: CalendarOccurrence[]
  /** All blocks in the range (booked, planned, template and calendar blocks) */
  existing: CalendarExistingBlock[]
  /** Deleted single occurrences (never recreated) */
  exceptions: Set<string>
  today: IsoDate
}

export interface PlaceCalendarEventsResult {
  create: CalendarOccurrence[]
  update: { id: number, start: number, end: number, title: string }[]
  remove: number[]
  /** Not created/moved because the slot is occupied (notice dialog) */
  conflicts: CalendarOccurrence[]
}

/**
 * Which calendar blocks to create, follow (update), remove or report as conflicts.
 * Pure - decides only, writes nothing. Never touches days before `today`.
 */
export function placeCalendarEvents(input: PlaceCalendarEventsInput): PlaceCalendarEventsResult {
  const { events, existing, exceptions, today } = input
  const inRange = existing.filter(block => block.date >= today)
  const existingByKey = new Map(inRange.filter(block => block.calendarKey).map(block => [block.calendarKey!, block]))
  const eventsByKey = new Map(events.map(event => [event.key, event]))

  const occupancy = new Map<IsoDate, (TimeRange & { id?: number })[]>()
  for (const block of inRange) {
    const day = occupancy.get(block.date) ?? []
    day.push(block)
    occupancy.set(block.date, day)
  }

  const create: CalendarOccurrence[] = []
  const update: { id: number, start: number, end: number, title: string }[] = []
  const remove: number[] = []
  const conflicts: CalendarOccurrence[] = []

  for (const block of inRange) {
    if (!block.calendarKey || block.calendarDetached || block.status === 'booked') continue
    const event = eventsByKey.get(block.calendarKey)
    if (!event || exceptions.has(block.calendarKey)) remove.push(block.id)
  }

  const sortedEvents = [...events]
    .filter(event => event.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start || (b.end - b.start) - (a.end - a.start))

  for (const event of sortedEvents) {
    if (exceptions.has(event.key)) continue
    const day = occupancy.get(event.date) ?? []
    const existingBlock = existingByKey.get(event.key)

    if (existingBlock && (existingBlock.calendarDetached || existingBlock.status === 'booked')) continue

    if (existingBlock) {
      const others = day.filter(b => b.id !== existingBlock.id)
      if (others.some(b => overlaps(b, event))) {
        remove.push(existingBlock.id)
        conflicts.push(event)
        occupancy.set(event.date, others)
        continue
      }
      if (existingBlock.start !== event.start || existingBlock.end !== event.end || existingBlock.note !== event.title) {
        update.push({ id: existingBlock.id, start: event.start, end: event.end, title: event.title })
      }
      const index = day.indexOf(existingBlock)
      day[index] = { ...existingBlock, start: event.start, end: event.end }
      continue
    }

    if (day.some(b => overlaps(b, event))) {
      conflicts.push(event)
      continue
    }
    create.push(event)
    day.push(event)
    occupancy.set(event.date, day)
  }

  return { create, update, remove: [...new Set(remove)], conflicts }
}

/** Limit `to` by the calendar horizon from `today`. */
export function calendarHorizon(today: IsoDate, to: IsoDate): IsoDate {
  const limit = addDays(today, CALENDAR_HORIZON_DAYS)
  return to < limit ? to : limit
}
