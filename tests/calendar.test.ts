import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CalendarFormatError, calendarBlockEdit, calendarHorizon, calendarSeriesUid, expandEvents, looksLikeHtml, placeCalendarEvents, resolveCalendarAccount, resolveCalendarAssignment, seriesBlocksToReassign } from '../shared/utils/calendar'
import type { CalendarExistingBlock, CalendarSeriesAssignment } from '../shared/utils/calendar'

function fixture(name: string): string {
  return readFileSync(join(process.cwd(), 'tests/fixtures', name), 'utf8')
}

describe('expandEvents', () => {
  it('converts a single TZID event to Berlin minutes, rounded to the 15-minute grid', () => {
    const events = expandEvents(fixture('calendar-single.ics'), '2026-06-01', '2026-06-14', 'Europe/Berlin').events
    expect(events).toEqual([
      { key: 'single-1@test', date: '2026-06-02', start: 540, end: 600, title: 'Sync mit Apollo' },
    ])
  })

  it('keeps the key of a non-recurring event when its time changes', () => {
    const moved = fixture('calendar-single.ics').replace('20260602T090500', '20260603T140000').replace('20260602T100500', '20260603T150000')
    expect(expandEvents(moved, '2026-06-01', '2026-06-14', 'Europe/Berlin').events).toEqual([
      { key: 'single-1@test', date: '2026-06-03', start: 840, end: 900, title: 'Sync mit Apollo' },
    ])
  })

  it('expands a recurring event, skips EXDATE and a cancelled occurrence, keeps a moved occurrence', () => {
    const events = expandEvents(fixture('calendar-recurring.ics'), '2026-06-01', '2026-06-14', 'Europe/Berlin').events
    expect(events.map(e => ({ date: e.date, start: e.start, end: e.end, title: e.title }))).toEqual([
      { date: '2026-06-01', start: 570, end: 585, title: 'Daily' },
      { date: '2026-06-02', start: 570, end: 585, title: 'Daily' },
      // 2026-06-03 skipped (EXDATE)
      { date: '2026-06-04', start: 630, end: 645, title: 'Daily (verschoben)' },
      // 2026-06-05 skipped (cancelled occurrence)
    ])
  })

  it('skips all-day events, cuts a midnight-spanning event at the day end, enforces a minimum 15 minutes', () => {
    const events = expandEvents(fixture('calendar-all-day-and-midnight.ics'), '2026-06-01', '2026-06-14', 'Europe/Berlin').events
    expect(events).toEqual([
      { key: 'midnight-1@test', date: '2026-06-02', start: 1380, end: 1440, title: 'Über Mitternacht' },
      { key: 'rounding-1@test', date: '2026-06-02', start: 540, end: 555, title: 'Sehr kurz' },
    ])
  })

  it('is limited to the given range', () => {
    const events = expandEvents(fixture('calendar-recurring.ics'), '2026-06-04', '2026-06-04', 'Europe/Berlin').events
    expect(events.map(e => e.date)).toEqual(['2026-06-04'])
  })

  it('converts UTC times and an IANA TZID without VTIMEZONE to Berlin, independent of the process time zone', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      'UID:utc-1@test',
      'DTSTART:20260602T070000Z',
      'DTEND:20260602T080000Z',
      'SUMMARY:UTC',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:new-york-1@test',
      'DTSTART;TZID=America/New_York:20260602T090000',
      'DTEND;TZID=America/New_York:20260602T093000',
      'SUMMARY:New York',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:floating-1@test',
      'DTSTART:20260602T110000',
      'DTEND:20260602T113000',
      'SUMMARY:Floating',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n')
    const events = expandEvents(ics, '2026-06-01', '2026-06-14', 'Europe/Berlin').events
    expect(events.map(e => ({ title: e.title, date: e.date, start: e.start, end: e.end }))).toEqual([
      { title: 'UTC', date: '2026-06-02', start: 540, end: 600 },
      { title: 'New York', date: '2026-06-02', start: 900, end: 930 },
      { title: 'Floating', date: '2026-06-02', start: 660, end: 690 },
    ])
  })

  it('reads an Outlook published calendar and skips only the event it cannot read', () => {
    const { events, skipped } = expandEvents(fixture('calendar-outlook.ics'), '2026-06-01', '2026-06-14', 'Europe/Berlin')
    expect(events.map(e => ({ title: e.title, date: e.date, start: e.start, end: e.end }))).toEqual([
      { title: 'Jour fixe Apollo', date: '2026-06-01', start: 540, end: 570 },
      { title: 'Jour fixe Apollo (verschoben)', date: '2026-06-03', start: 660, end: 690 },
      { title: 'Jour fixe Apollo', date: '2026-06-08', start: 540, end: 570 },
      { title: 'Kundentermin', date: '2026-06-02', start: 840, end: 885 },
      { title: 'Sync Seattle', date: '2026-06-02', start: 1020, end: 1050 },
      { title: 'Ohne Zeitzonen-Definition', date: '2026-06-04', start: 600, end: 660 },
    ])
    expect(events[0]!.key).toBe('040000008200E00074C5B7101A82E00800000000A1B2C3D4E5F6D901000000000000000010000000F1E2D3C4B5A69788796A5B4C3D2E1F00|2026-06-01T09:00:00')
    expect(skipped).toHaveLength(1)
  })

  it('skips an event with a broken line and keeps the others', () => {
    const ics = fixture('calendar-outlook.ics')
      .replace('RRULE:FREQ=WEEKLY;UNTIL=nicht-gueltig;BYDAY=TU', 'RRULE:FREQ=WEEKLY;BYDAY=TU')
      .replace('SUMMARY;LANGUAGE=de-DE:Kundentermin', 'SUMMARY;LANGUAGE=de-DE:Kundentermin\r\nkeine gültige Zeile')
    const { events, skipped } = expandEvents(ics, '2026-06-01', '2026-06-14', 'Europe/Berlin')
    expect(events.map(e => e.title)).not.toContain('Kundentermin')
    expect(events.filter(e => e.title === 'Kaputte Regel').map(e => e.date)).toEqual(['2026-06-02', '2026-06-09'])
    expect(skipped).toHaveLength(1)
  })

  it('rejects only a text without VCALENDAR', () => {
    expect(() => expandEvents('<!DOCTYPE html><html></html>', '2026-06-01', '2026-06-14', 'Europe/Berlin')).toThrow(CalendarFormatError)
    expect(expandEvents('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n', '2026-06-01', '2026-06-14', 'Europe/Berlin')).toEqual({ events: [], skipped: [] })
  })
})

describe('looksLikeHtml', () => {
  it('detects an HTML page by content type or by its first character', () => {
    expect(looksLikeHtml('text/html; charset=utf-8', 'BEGIN:VCALENDAR')).toBe(true)
    expect(looksLikeHtml('text/calendar', '\r\n  <!DOCTYPE html>')).toBe(true)
    expect(looksLikeHtml('text/calendar; charset=utf-8', 'BEGIN:VCALENDAR')).toBe(false)
    expect(looksLikeHtml(null, 'BEGIN:VCALENDAR')).toBe(false)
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

describe('calendarSeriesUid', () => {
  it('is the key itself for a non-recurring event', () => {
    expect(calendarSeriesUid('single-1@test')).toBe('single-1@test')
  })

  it('is the part before the recurrence id for a recurring occurrence', () => {
    expect(calendarSeriesUid('daily-1@test|20260601T090000Z')).toBe('daily-1@test')
  })
})

describe('resolveCalendarAssignment', () => {
  const accounts = [
    { id: 1, aliases: ['apollo'], status: 'active' as const },
    { id: 2, aliases: ['zeus'], status: 'archived' as const },
  ]

  it('uses the series assignment before the alias match', () => {
    const event = { key: 'daily-1@test|20260601T090000Z', date: today, start: 540, end: 600, title: 'Sync mit Apollo' }
    const seriesAssignments = new Map<string, CalendarSeriesAssignment>([['daily-1@test', { uid: 'daily-1@test', taskId: 7, accountId: null }]])
    expect(resolveCalendarAssignment(event, seriesAssignments, accounts, 9)).toEqual({ taskId: 7, accountId: 9 })
  })

  it('falls back to the alias match, then the default account, without a series assignment', () => {
    const matched = { key: 'a', date: today, start: 540, end: 600, title: 'Sync mit Apollo' }
    const unmatched = { key: 'b', date: today, start: 540, end: 600, title: 'Daily' }
    expect(resolveCalendarAssignment(matched, new Map(), accounts, 9)).toEqual({ taskId: null, accountId: 1 })
    expect(resolveCalendarAssignment(unmatched, new Map(), accounts, 9)).toEqual({ taskId: null, accountId: 9 })
  })
})

describe('calendarBlockEdit', () => {
  const previous = { date: '2026-06-02', start: 540, end: 600, kind: 'work' as const, taskId: null, accountId: 1, calendarKey: 'daily-1@test|20260602T070000Z', calendarDetached: false }

  it('keeps following the calendar when only the assignment changes and remembers it for the series', () => {
    expect(calendarBlockEdit(previous, { ...previous, taskId: 7, accountId: 2 }, 'series'))
      .toEqual({ detaches: false, seriesUid: 'daily-1@test', assignmentOverride: false })
  })

  it('detaches on a date, start or end change', () => {
    expect(calendarBlockEdit(previous, { ...previous, start: 555 }, 'series').detaches).toBe(true)
    expect(calendarBlockEdit(previous, { ...previous, end: 615 }, 'series').detaches).toBe(true)
    expect(calendarBlockEdit(previous, { ...previous, date: '2026-06-03' }, 'series').detaches).toBe(true)
    expect(calendarBlockEdit({ ...previous, calendarDetached: true }, { ...previous, start: 555 }, 'series').detaches).toBe(false)
  })

  it('marks a single-occurrence reassignment as override without touching the series', () => {
    expect(calendarBlockEdit(previous, { ...previous, accountId: 2 }, 'occurrence'))
      .toEqual({ detaches: false, seriesUid: null, assignmentOverride: true })
  })

  it('leaves series and override alone when the assignment is unchanged or the block becomes a break', () => {
    expect(calendarBlockEdit(previous, { ...previous, accountId: 1 }, 'series'))
      .toEqual({ detaches: false, seriesUid: null, assignmentOverride: undefined })
    expect(calendarBlockEdit(previous, { ...previous, kind: 'break', taskId: null, accountId: null }, 'series'))
      .toEqual({ detaches: false, seriesUid: null, assignmentOverride: undefined })
  })

  it('uses the event itself as the series of a non-recurring event and ignores blocks without calendar', () => {
    expect(calendarBlockEdit({ ...previous, calendarKey: 'single-1@test' }, { ...previous, accountId: 2 }, 'series').seriesUid).toBe('single-1@test')
    expect(calendarBlockEdit({ ...previous, calendarKey: null }, { ...previous, start: 555, accountId: 2 }, 'series'))
      .toEqual({ detaches: false, seriesUid: null, assignmentOverride: undefined })
  })
})

describe('seriesBlocksToReassign', () => {
  const occurrence = { kind: 'work' as const, status: 'planned' as const, calendarDetached: false, calendarAssignmentOverride: false }
  const blocks = [
    { ...occurrence, id: 1, date: '2026-06-01', calendarKey: 'daily-1@test|20260601T070000Z' },
    { ...occurrence, id: 2, date: '2026-06-02', calendarKey: 'daily-1@test|20260602T070000Z' },
    { ...occurrence, id: 3, date: '2026-06-03', calendarKey: 'daily-1@test|20260603T070000Z', status: 'booked' as const },
    { ...occurrence, id: 4, date: '2026-06-04', calendarKey: 'daily-1@test|20260604T070000Z', calendarDetached: true },
    { ...occurrence, id: 5, date: '2026-06-05', calendarKey: 'daily-1@test|20260605T070000Z', calendarAssignmentOverride: true },
    { ...occurrence, id: 6, date: '2026-06-08', calendarKey: 'daily-1@test|20260608T070000Z', kind: 'break' as const },
    { ...occurrence, id: 7, date: '2026-05-29', calendarKey: 'daily-1@test|20260529T070000Z' },
    { ...occurrence, id: 8, date: '2026-06-02', calendarKey: 'weekly-1@test|20260602T120000Z' },
    { ...occurrence, id: 9, date: '2026-06-09', calendarKey: 'daily-1@test|20260609T070000Z' },
  ]

  it('reassigns the planned, following occurrences of the series from today on', () => {
    expect(seriesBlocksToReassign(blocks, 'daily-1@test', today, 2)).toEqual([1, 9])
  })

  it('keeps booked, detached, overridden, past and other series blocks unchanged', () => {
    const reassigned = seriesBlocksToReassign(blocks, 'daily-1@test', today, 2)
    for (const id of [3, 4, 5, 6, 7, 8]) expect(reassigned).not.toContain(id)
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
    expect(result.update).toEqual([{ id: 1, date: today, start: 600, end: 660, title: 'Neuer Titel' }])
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

  it('follows an event moved to another day and frees the old slot', () => {
    const events = [
      { key: 'a', date: '2026-06-02', start: 540, end: 600, title: 'Meeting' },
      { key: 'b', date: today, start: 540, end: 600, title: 'Neu' },
    ]
    const existing = [block({ id: 1, date: today, start: 540, end: 600, calendarKey: 'a', note: 'Meeting' })]
    const result = placeCalendarEvents({ events, existing, exceptions: new Set(), today })
    expect(result.update).toEqual([{ id: 1, date: '2026-06-02', start: 540, end: 600, title: 'Meeting' }])
    expect(result.create.map(e => e.key)).toEqual(['b'])
    expect(result.conflicts).toEqual([])
  })

  it('a block removed in the same pass frees its slot for another event', () => {
    const events = [{ key: 'new', date: today, start: 540, end: 600, title: 'Neu' }]
    const existing = [block({ id: 1, date: today, start: 540, end: 600, calendarKey: 'cancelled' })]
    const result = placeCalendarEvents({ events, existing, exceptions: new Set(), today })
    expect(result.remove).toEqual([1])
    expect(result.create).toEqual(events)
    expect(result.conflicts).toEqual([])
  })

  it('without any events (URL removed) removes only planned, not detached calendar blocks', () => {
    const existing = [
      block({ id: 1, date: today, start: 540, end: 600, calendarKey: 'a' }),
      block({ id: 2, date: today, start: 600, end: 660, calendarKey: 'b', status: 'booked' }),
      block({ id: 3, date: today, start: 660, end: 720, calendarKey: 'c', calendarDetached: true }),
      block({ id: 4, date: today, start: 720, end: 780 }),
      block({ id: 5, date: '2026-05-31', start: 540, end: 600, calendarKey: 'd' }),
    ]
    const result = placeCalendarEvents({ events: [], existing, exceptions: new Set(), today })
    expect(result.remove).toEqual([1])
  })
})

describe('calendarHorizon', () => {
  it('limits to 14 days from today', () => {
    expect(calendarHorizon('2026-06-01', '2026-07-31')).toBe('2026-06-15')
    expect(calendarHorizon('2026-06-01', '2026-06-05')).toBe('2026-06-05')
  })
})
