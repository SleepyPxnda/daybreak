import ICAL from 'ical.js'
import type { BlockKind, BlockStatus, TimeRange } from './blocks'
import { overlaps } from './blocks'
import type { IsoDate } from './time'
import { GRID_MIN, DAY_MIN, addDays } from './time'
import { normalizeForComparison } from './text'

/** How far into the future calendar events are materialized at most (same horizon as templates). */
export const CALENDAR_HORIZON_DAYS = 14

/** Maximum occurrences expanded per event - guards against unbounded recurring rules. */
const MAX_OCCURRENCES_PER_EVENT = 5000

export interface CalendarOccurrence {
  /** `UID|RECURRENCE-ID` (or `UID` for a non-recurring event) - identifies one occurrence across fetches */
  key: string
  date: IsoDate
  start: number
  end: number
  title: string
}

function roundToGrid(minutes: number): number {
  return Math.round(minutes / GRID_MIN) * GRID_MIN
}

function zonedParts(instant: number, timeZone: string): Record<string, string> {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant))
  return Object.fromEntries(parts.map(part => [part.type, part.value]))
}

/** Calendar date and minutes-since-midnight of an instant, read in `timeZone`. */
function zonedDateAndMinutes(instant: number, timeZone: string): { date: IsoDate, minutes: number } {
  const lookup = zonedParts(instant, timeZone)
  return {
    date: `${lookup.year}-${lookup.month}-${lookup.day}`,
    minutes: Number(lookup.hour) * 60 + Number(lookup.minute),
  }
}

function isKnownTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone })
    return true
  }
  catch {
    return false
  }
}

function utcOffsetMs(instant: number, timeZone: string): number {
  const lookup = zonedParts(instant, timeZone)
  const wallClock = Date.UTC(Number(lookup.year), Number(lookup.month) - 1, Number(lookup.day), Number(lookup.hour), Number(lookup.minute), Number(lookup.second))
  return wallClock - Math.floor(instant / 1000) * 1000
}

function tzidOf(item: ICAL.Event, propertyName: 'dtstart' | 'dtend'): string | undefined {
  const tzid = item.component.getFirstProperty(propertyName)?.getParameter('tzid')
  return typeof tzid === 'string' ? tzid : undefined
}

function instantOf(time: ICAL.Time, tzid: string | undefined, fallbackTimeZone: string): number {
  if (time.zone && time.zone.tzid !== 'floating') return time.toUnixTime() * 1000
  const timeZone = tzid && isKnownTimeZone(tzid) ? tzid : fallbackTimeZone
  const wallClock = Date.UTC(time.year, time.month - 1, time.day, time.hour, time.minute, time.second)
  const guess = wallClock - utcOffsetMs(wallClock, timeZone)
  return wallClock - utcOffsetMs(guess, timeZone)
}

export class CalendarFormatError extends Error {}

export interface CalendarExpansion {
  events: CalendarOccurrence[]
  skipped: string[]
}

const CALENDAR_COMPONENT_PATTERN = /^BEGIN:(VEVENT|VTIMEZONE)\r?\n[\s\S]*?^END:\1\r?$/gim

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function looksLikeHtml(contentType: string | null, body: string): boolean {
  return /text\/html/i.test(contentType ?? '') || body.trimStart().startsWith('<')
}

function parseCalendar(icsText: string): { calendar: ICAL.Component, skipped: string[] } {
  if (!/^BEGIN:VCALENDAR\r?$/im.test(icsText)) throw new CalendarFormatError('BEGIN:VCALENDAR missing')
  try {
    return { calendar: new ICAL.Component(ICAL.parse(icsText)), skipped: [] }
  }
  catch {
    const calendar = new ICAL.Component('vcalendar')
    const skipped: string[] = []
    for (const [chunk, name] of icsText.matchAll(CALENDAR_COMPONENT_PATTERN)) {
      try {
        const wrapped = new ICAL.Component(ICAL.parse(`BEGIN:VCALENDAR\r\n${chunk}\r\nEND:VCALENDAR\r\n`))
        for (const subcomponent of wrapped.getAllSubcomponents()) calendar.addSubcomponent(subcomponent)
      }
      catch (error) {
        if (name!.toUpperCase() === 'VEVENT') skipped.push(errorMessage(error))
      }
    }
    return { calendar, skipped }
  }
}

function expandEvent(vevent: ICAL.Component, from: IsoDate, to: IsoDate, timeZone: string): CalendarOccurrence[] {
  const event = new ICAL.Event(vevent)
  const result: CalendarOccurrence[] = []
  const iterator = event.iterator()
  let next: ICAL.Time | null
  let guard = 0
  while ((next = iterator.next()) && guard++ < MAX_OCCURRENCES_PER_EVENT) {
    const details = event.getOccurrenceDetails(next)
    const startTzid = tzidOf(details.item, 'dtstart')
    const startInstant = instantOf(details.startDate, startTzid, timeZone)
    const zoned = zonedDateAndMinutes(startInstant, timeZone)
    if (zoned.date > to) break
    if (zoned.date < from) continue
    if (details.startDate.isDate) continue // all-day
    if (details.item.component.getFirstPropertyValue('status') === 'CANCELLED') continue

    const start = roundToGrid(zoned.minutes)
    const durationMin = (instantOf(details.endDate, tzidOf(details.item, 'dtend') ?? startTzid, timeZone) - startInstant) / 60_000
    let end = roundToGrid(Math.min(zoned.minutes + durationMin, DAY_MIN))
    if (end - start < GRID_MIN) end = Math.min(start + GRID_MIN, DAY_MIN)
    if (end <= start) continue

    result.push({
      key: event.isRecurring() ? `${event.uid}|${details.recurrenceId.toString()}` : event.uid,
      date: zoned.date,
      start,
      end,
      title: details.item.summary ?? '',
    })
  }
  return result
}

/**
 * Expands every VEVENT of an ICS calendar (including recurrence, EXDATE and moved
 * RECURRENCE-ID occurrences) into plain occurrences in `[from, to]` (both inclusive),
 * converted to `timeZone`. Cancelled and all-day occurrences are skipped; occurrences
 * spanning midnight are cut at the day end. An event that cannot be read is skipped and
 * its error message listed in `skipped`; only a text without VCALENDAR throws
 * `CalendarFormatError`. Pure - parses only, writes nothing.
 */
export function expandEvents(icsText: string, from: IsoDate, to: IsoDate, timeZone: string): CalendarExpansion {
  const { calendar, skipped } = parseCalendar(icsText)
  for (const vtimezone of calendar.getAllSubcomponents('vtimezone')) {
    try {
      ICAL.TimezoneService.register(vtimezone)
    }
    catch {
      continue
    }
  }

  const events: CalendarOccurrence[] = []
  for (const vevent of calendar.getAllSubcomponents('vevent')) {
    if (vevent.hasProperty('recurrence-id')) continue // handled as an exception of its master below
    try {
      events.push(...expandEvent(vevent, from, to, timeZone))
    }
    catch (error) {
      skipped.push(errorMessage(error))
    }
  }
  return { events, skipped }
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

/** UID of the series an occurrence belongs to: the key itself for a non-recurring event, the part before `|RECURRENCE-ID` for a recurring one. */
export function calendarSeriesUid(key: string): string {
  const separator = key.indexOf('|')
  return separator === -1 ? key : key.slice(0, separator)
}

export interface CalendarSeriesAssignment {
  uid: string
  taskId: number | null
  accountId: number | null
}

/**
 * Assignment of a new calendar block, in order: (1) the assignment the person chose for
 * this event series, (2) a title alias match, (3) the default account for events.
 */
export function resolveCalendarAssignment<T extends { id: number, aliases: string[], status: 'active' | 'archived' }>(
  event: CalendarOccurrence,
  seriesAssignments: Map<string, CalendarSeriesAssignment>,
  accounts: T[],
  defaultAccountId: number,
): { taskId: number | null, accountId: number } {
  const series = seriesAssignments.get(calendarSeriesUid(event.key))
  if (series) return { taskId: series.taskId, accountId: series.accountId ?? defaultAccountId }
  return { taskId: null, accountId: resolveCalendarAccount(event.title, accounts, defaultAccountId) }
}

export type CalendarAssignmentScope = 'series' | 'occurrence'

export interface CalendarEditedBlock extends TimeRange {
  date: IsoDate
  kind: BlockKind
  taskId: number | null
  accountId: number | null
}

export interface CalendarBlockEdit {
  detaches: boolean
  seriesUid: string | null
  assignmentOverride: boolean | undefined
}

export function calendarBlockEdit(
  previous: CalendarEditedBlock & { calendarKey: string | null, calendarDetached: boolean },
  next: CalendarEditedBlock,
  scope: CalendarAssignmentScope,
): CalendarBlockEdit {
  if (previous.calendarKey == null) return { detaches: false, seriesUid: null, assignmentOverride: undefined }
  const timeChanged = next.date !== previous.date || next.start !== previous.start || next.end !== previous.end
  const assignmentChanged = next.kind === 'work' && (next.taskId !== previous.taskId || next.accountId !== previous.accountId)
  return {
    detaches: timeChanged && !previous.calendarDetached,
    seriesUid: assignmentChanged && scope === 'series' ? calendarSeriesUid(previous.calendarKey) : null,
    assignmentOverride: assignmentChanged ? scope === 'occurrence' : undefined,
  }
}

export interface CalendarSeriesBlock {
  id: number
  date: IsoDate
  kind: BlockKind
  status: BlockStatus
  calendarKey: string | null
  calendarDetached: boolean
  calendarAssignmentOverride: boolean
}

export function seriesBlocksToReassign(blocks: CalendarSeriesBlock[], seriesUid: string, today: IsoDate, editedId: number): number[] {
  return blocks
    .filter(block => block.id !== editedId
      && block.date >= today
      && block.kind === 'work'
      && block.status === 'planned'
      && !block.calendarDetached
      && !block.calendarAssignmentOverride
      && block.calendarKey != null
      && calendarSeriesUid(block.calendarKey) === seriesUid)
    .map(block => block.id)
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
  update: { id: number, date: IsoDate, start: number, end: number, title: string }[]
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

  const create: CalendarOccurrence[] = []
  const update: { id: number, date: IsoDate, start: number, end: number, title: string }[] = []
  const remove: number[] = []
  const conflicts: CalendarOccurrence[] = []

  for (const block of inRange) {
    if (!block.calendarKey || block.calendarDetached || block.status === 'booked') continue
    const event = eventsByKey.get(block.calendarKey)
    if (!event || exceptions.has(block.calendarKey)) remove.push(block.id)
  }

  const occupancy = new Map<IsoDate, (TimeRange & { id?: number })[]>()
  for (const block of inRange) {
    if (remove.includes(block.id)) continue
    const day = occupancy.get(block.date) ?? []
    day.push(block)
    occupancy.set(block.date, day)
  }

  const sortedEvents = [...events]
    .filter(event => event.date >= today)
    .sort((a, b) => Number(existingByKey.has(b.key)) - Number(existingByKey.has(a.key)) || a.date.localeCompare(b.date) || a.start - b.start || (b.end - b.start) - (a.end - a.start))

  for (const event of sortedEvents) {
    if (exceptions.has(event.key)) continue
    const day = occupancy.get(event.date) ?? []
    const existingBlock = existingByKey.get(event.key)

    if (existingBlock && (existingBlock.calendarDetached || existingBlock.status === 'booked')) continue

    if (existingBlock) {
      const previousDay = occupancy.get(existingBlock.date) ?? []
      occupancy.set(existingBlock.date, previousDay.filter(b => b.id !== existingBlock.id))
      const others = occupancy.get(event.date) ?? []
      if (others.some(b => overlaps(b, event))) {
        remove.push(existingBlock.id)
        conflicts.push(event)
        continue
      }
      if (existingBlock.date !== event.date || existingBlock.start !== event.start || existingBlock.end !== event.end || existingBlock.note !== event.title) {
        update.push({ id: existingBlock.id, date: event.date, start: event.start, end: event.end, title: event.title })
      }
      occupancy.set(event.date, [...others, { id: existingBlock.id, start: event.start, end: event.end }])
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
