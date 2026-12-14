import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { calendarHorizon, expandEvents, placeCalendarEvents, resolveCalendarAccount } from '../shared/utils/calendar'
import type { CalendarExistingBlock } from '../shared/utils/calendar'

function fixture(name: string): string {
  return readFileSync(join(process.cwd(), 'tests/fixtures', name), 'utf8')
}

describe('expandEvents', () => {
  it('converts a single TZID event to Berlin minutes, rounded to the 15-minute grid', () => {
    const events = expandEvents(fixture('calendar-single.ics'), '2026-06-01', '2026-06-14', 'Europe/Berlin')
    expect(events).toEqual([
      { key: 'single-1@test|2026-06-02T09:05:00', date: '2026-06-02', start: 540, end: 600, title: 'Sync mit Apollo' },
    ])
  })

  it('expands a recurring event, skips EXDATE and a cancelled occurrence, keeps a moved occurrence', () => {
    const events = expandEvents(fixture('calendar-recurring.ics'), '2026-06-01', '2026-06-14', 'Europe/Berlin')
    expect(events.map(e => ({ date: e.date, start: e.start, end: e.end, title: e.title }))).toEqual([
      { date: '2026-06-01', start: 570, end: 585, title: 'Daily' },
      { date: '2026-06-02', start: 570, end: 585, title: 'Daily' },
      // 2026-06-03 skipped (EXDATE)
      { date: '2026-06-04', start: 630, end: 645, title: 'Daily (verschoben)' },
      // 2026-06-05 skipped (cancelled occurrence)
    ])
  })

  it('skips all-day events, cuts a midnight-spanning event at the day end, enforces a minimum 15 minutes', () => {
    const events = expandEvents(fixture('calendar-all-day-and-midnight.ics'), '2026-06-01', '2026-06-14', 'Europe/Berlin')
    expect(events).toEqual([
      { key: 'midnight-1@test|2026-06-02T23:00:00', date: '2026-06-02', start: 1380, end: 1440, title: 'Über Mitternacht' },
      { key: 'rounding-1@test|2026-06-02T09:05:00', date: '2026-06-02', start: 540, end: 555, title: 'Sehr kurz' },
    ])
  })

  it('is limited to the given range', () => {
    const events = expandEvents(fixture('calendar-recurring.ics'), '2026-06-04', '2026-06-04', 'Europe/Berlin')
    expect(events.map(e => e.date)).toEqual(['2026-06-04'])
  })
})

describe('resolveCalendarAccount', () => {
  const accounts = [
    { id: 1, aliases: ['apollo'], status: 'active' as const },
    { id: 2, aliases: ['zeus'], status: 'archived' as const },
  ]

  it('matches a word of the title against an active account alias, case-insensitive', () => {
    expect(resolveCalendarAccount('Sync mit APOLLO', accounts, 9)).toBe(1)
  })

  it('falls back to the default account for an archived alias or no match', () => {
    expect(resolveCalendarAccount('Sync mit Zeus', accounts, 9)).toBe(9)
    expect(resolveCalendarAccount('Daily', accounts, 9)).toBe(9)
  })
})

const today = '2026-06-01'

function block(part: Partial<CalendarExistingBlock> & Pick<CalendarExistingBlock, 'id' | 'date' | 'start' | 'end'>): CalendarExistingBlock {
  return { calendarDetached: false, status: 'planned', calendarKey: null, note: null, ...part }
}

describe('placeCalendarEvents', () => {
  it('creates a block per new occurrence', () => {
    const events = [{ key: 'a', date: today, start: 540, end: 600, title: 'Meeting' }]
    const result = placeCalendarEvents({ events, existing: [], exceptions: new Set(), today })
    expect(result).toEqual({ create: events, update: [], remove: [], conflicts: [] })
  })

  it('reports a conflict instead of creating when the slot is already occupied', () => {
    const events = [{ key: 'a', date: today, start: 540, end: 600, title: 'Meeting' }]
    const existing = [block({ id: 1, date: today, start: 570, end: 630 })]
    const result = placeCalendarEvents({ events, existing, exceptions: new Set(), today })
    expect(result.create).toEqual([])
    expect(result.conflicts).toEqual(events)
  })

  it('between two competing calendar events, the earlier start wins, the other becomes a conflict', () => {
    const events = [
      { key: 'late', date: today, start: 600, end: 660, title: 'B' },
      { key: 'early', date: today, start: 540, end: 630, title: 'A' },
    ]
    const result = placeCalendarEvents({ events, existing: [], exceptions: new Set(), today })
    expect(result.create.map(e => e.key)).toEqual(['early'])
    expect(result.conflicts.map(e => e.key)).toEqual(['late'])
  })

  it('does not recreate a deleted occurrence (exception)', () => {
    const events = [{ key: 'a', date: today, start: 540, end: 600, title: 'Meeting' }]
    const result = placeCalendarEvents({ events, existing: [], exceptions: new Set(['a']), today })
    expect(result.create).toEqual([])
  })

  it('follows a still planned block to the event\'s new time and title', () => {
    const events = [{ key: 'a', date: today, start: 600, end: 660, title: 'Neuer Titel' }]
    const existing = [block({ id: 1, date: today, start: 540, end: 600, calendarKey: 'a', note: 'Alter Titel' })]
    const result = placeCalendarEvents({ events, existing, exceptions: new Set(), today })
    expect(result.update).toEqual([{ id: 1, start: 600, end: 660, title: 'Neuer Titel' }])
    expect(result.remove).toEqual([])
  })

  it('removes the block and reports a conflict when the new time now overlaps another block', () => {
    const events = [{ key: 'a', date: today, start: 600, end: 660, title: 'Meeting' }]
    const existing = [
      block({ id: 1, date: today, start: 540, end: 600, calendarKey: 'a' }),
      block({ id: 2, date: today, start: 630, end: 690 }),
    ]
    const result = placeCalendarEvents({ events, existing, exceptions: new Set(), today })
    expect(result.remove).toEqual([1])
    expect(result.conflicts).toEqual(events)
  })

  it('removes a planned calendar block whose event was deleted or cancelled', () => {
    const existing = [block({ id: 1, date: today, start: 540, end: 600, calendarKey: 'a' })]
    const result = placeCalendarEvents({ events: [], existing, exceptions: new Set(), today })
    expect(result.remove).toEqual([1])
  })

  it('never touches booked or detached blocks', () => {
    const existing = [
      block({ id: 1, date: today, start: 540, end: 600, calendarKey: 'a', status: 'booked' }),
      block({ id: 2, date: today, start: 660, end: 720, calendarKey: 'b', calendarDetached: true }),
    ]
    const result = placeCalendarEvents({ events: [], existing, exceptions: new Set(), today })
    expect(result.remove).toEqual([])
    expect(result.update).toEqual([])
  })

  it('a deleted exception for an existing block key keeps it removed, not recreated', () => {
    const events = [{ key: 'a', date: today, start: 540, end: 600, title: 'Meeting' }]
    const result = placeCalendarEvents({ events, existing: [], exceptions: new Set(['a']), today })
    expect(result.create).toEqual([])
    expect(result.remove).toEqual([])
  })

  it('never touches days before today', () => {
    const events = [{ key: 'a', date: '2026-05-31', start: 540, end: 600, title: 'Meeting' }]
    const existing = [block({ id: 1, date: '2026-05-31', start: 600, end: 660, calendarKey: 'old' })]
    const result = placeCalendarEvents({ events, existing, exceptions: new Set(), today })
    expect(result).toEqual({ create: [], update: [], remove: [], conflicts: [] })
  })
})

describe('calendarHorizon', () => {
  it('limits to 14 days from today', () => {
    expect(calendarHorizon('2026-06-01', '2026-07-31')).toBe('2026-06-15')
    expect(calendarHorizon('2026-06-01', '2026-06-05')).toBe('2026-06-05')
  })
})
