import { and, eq, gt, gte, inArray, isNotNull, lt, lte, or } from 'drizzle-orm'
import { account, block, calendarEvent, calendarException, calendarSeriesAssignment, settings as settingsTable } from '../db/schema'
import { db } from '../db/client'
import type { Settings } from '#shared/utils/settings'
import type { CalendarExpansion, CalendarOccurrence, CalendarSeriesAssignment } from '#shared/utils/calendar'
import { CALENDAR_HORIZON_DAYS, calendarHorizon, expandEvents, looksLikeHtml, placeCalendarEvents, resolveCalendarAssignment } from '#shared/utils/calendar'
import type { IsoDate } from '#shared/utils/time'
import { addDays, today } from '#shared/utils/time'

const CALENDAR_URL_KEY = 'calendarUrl'
const FETCH_TIMEOUT_MS = 15_000
export const CALENDAR_REFRESH_INTERVAL_MS = 15 * 60_000
const TIME_ZONE = 'Europe/Berlin'

export async function loadCalendarUrl(): Promise<string | null> {
  const [row] = await db.select().from(settingsTable).where(eq(settingsTable.key, CALENDAR_URL_KEY))
  return typeof row?.value === 'string' ? row.value : null
}

export async function saveCalendarUrl(url: string | null): Promise<void> {
  if (url === null) {
    await db.delete(settingsTable).where(eq(settingsTable.key, CALENDAR_URL_KEY))
    await db.delete(calendarEvent)
    await saveSettings({ calendarFetchedAt: null, calendarEventCount: null, calendarSkippedCount: null, calendarError: null })
    return
  }
  await db.insert(settingsTable).values({ key: CALENDAR_URL_KEY, value: url })
    .onConflictDoUpdate({ target: settingsTable.key, set: { value: url } })
}

/** Removing the URL stops fetching and removes all still planned, not detached calendar blocks from today on. */
export async function removeCalendarBlocks(): Promise<void> {
  const existing = await db.select({
    id: block.id,
    date: block.date,
    start: block.start,
    end: block.end,
    calendarKey: block.calendarKey,
    calendarDetached: block.calendarDetached,
    status: block.status,
  }).from(block).where(and(gte(block.date, today()), isNotNull(block.calendarKey)))
  const { remove } = placeCalendarEvents({ events: [], existing, exceptions: new Set(), today: today() })
  if (remove.length) await db.delete(block).where(inArray(block.id, remove))
}

type RefreshResult = { fetchedAt: string, count: number, error: null } | { fetchedAt: null, count: null, error: string }

let refreshInFlight: Promise<RefreshResult> | null = null
let lastAttemptAt = 0

/** Fetches, parses and caches the calendar (15s timeout, webcal:// -> https://). Keeps the last good data on failure. */
export function refreshCalendar(): Promise<RefreshResult> {
  refreshInFlight ??= fetchAndCacheCalendar().finally(() => {
    refreshInFlight = null
  })
  return refreshInFlight
}

async function fetchAndCacheCalendar(): Promise<RefreshResult> {
  const url = await loadCalendarUrl()
  if (!url) return { fetchedAt: null, count: null, error: 'Keine Kalender-URL hinterlegt' }
  lastAttemptAt = Date.now()
  const fetchUrl = url.replace(/^webcal:\/\//i, 'https://')
  let icsText: string
  let contentType: string | null
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
    try {
      const response = await fetch(fetchUrl, { signal: controller.signal })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      contentType = response.headers.get('content-type')
      icsText = await response.text()
    } finally {
      clearTimeout(timeout)
    }
  } catch {
    const error = 'Kalender nicht erreichbar'
    await saveSettings({ calendarError: error })
    return { fetchedAt: null, count: null, error }
  }

  if (looksLikeHtml(contentType, icsText)) {
    const error = 'Das ist der HTML-Link – bitte den ICS-Link aus „Kalender veröffentlichen“ nehmen'
    await saveSettings({ calendarError: error })
    return { fetchedAt: null, count: null, error }
  }

  const from = today()
  const to = addDays(from, CALENDAR_HORIZON_DAYS)
  let expansion: CalendarExpansion
  try {
    expansion = expandEvents(icsText, from, to, TIME_ZONE)
  } catch (parseError) {
    console.warn('[daybreak] Kalender: keine gültige ICS-Datei', parseError instanceof Error ? parseError.message : parseError)
    const error = 'Keine gültige ICS-Datei'
    await saveSettings({ calendarError: error })
    return { fetchedAt: null, count: null, error }
  }
  const { events, skipped } = expansion
  if (skipped.length) console.warn(`[daybreak] Kalender: ${skipped.length} Termin(e) übersprungen`, skipped)

  const fetchedAt = new Date().toISOString()
  await db.transaction(async (tx) => {
    await tx.delete(calendarEvent)
    if (events.length) await tx.insert(calendarEvent).values(events.map(e => ({ ...e, fetchedAt })))
  })
  await saveSettings({ calendarFetchedAt: fetchedAt, calendarEventCount: events.length, calendarSkippedCount: skipped.length, calendarError: null })
  return { fetchedAt, count: events.length, error: null }
}

/** Fetches again when a day is loaded and the last fetch is older than 15 minutes. */
export async function refreshCalendarIfStale(settings: Settings): Promise<void> {
  if (!(await loadCalendarUrl())) return
  const lastFetchAt = Math.max(lastAttemptAt, settings.calendarFetchedAt ? new Date(settings.calendarFetchedAt).getTime() : 0)
  if (Date.now() - lastFetchAt > CALENDAR_REFRESH_INTERVAL_MS) await refreshCalendar()
}

/** Creates, follows or removes planned calendar blocks in the range (at most 14 days ahead). Returns conflicts for the notice. */
export async function materializeCalendar(from: IsoDate, to: IsoDate, settings: Settings) {
  const defaultAccountId = settings.calendarAccountId
  if (defaultAccountId === null || !(await loadCalendarUrl())) return { conflicts: [] as CalendarOccurrence[] }

  const rangeTo = calendarHorizon(today(), to)
  if (from > rangeTo) return { conflicts: [] as CalendarOccurrence[] }

  const eventColumns = { key: calendarEvent.key, date: calendarEvent.date, start: calendarEvent.start, end: calendarEvent.end, title: calendarEvent.title }
  const blockColumns = {
    id: block.id,
    date: block.date,
    start: block.start,
    end: block.end,
    calendarKey: block.calendarKey,
    calendarDetached: block.calendarDetached,
    status: block.status,
    note: block.note,
  }
  const [eventsInRange, blocksInRange, exceptions, accounts, seriesAssignments] = await Promise.all([
    db.select(eventColumns).from(calendarEvent).where(and(gte(calendarEvent.date, from), lte(calendarEvent.date, rangeTo))),
    db.select(blockColumns).from(block).where(and(gte(block.date, from), lte(block.date, rangeTo))),
    db.select().from(calendarException),
    db.select({ id: account.id, aliases: account.aliases, status: account.status }).from(account),
    db.select().from(calendarSeriesAssignment),
  ])
  const seriesAssignmentMap = new Map<string, CalendarSeriesAssignment>(seriesAssignments.map(series => [series.uid, series]))

  const blockKeys = blocksInRange.flatMap(existingBlock => existingBlock.calendarKey ? [existingBlock.calendarKey] : [])
  const eventKeys = eventsInRange.map(event => event.key)
  const [eventsOutsideRange, blocksOutsideRange] = await Promise.all([
    blockKeys.length ? db.select(eventColumns).from(calendarEvent).where(and(inArray(calendarEvent.key, blockKeys), or(lt(calendarEvent.date, from), gt(calendarEvent.date, rangeTo)))) : [],
    eventKeys.length ? db.select(blockColumns).from(block).where(and(inArray(block.calendarKey, eventKeys), or(lt(block.date, from), gt(block.date, rangeTo)))) : [],
  ])
  const otherDates = [...new Set([...eventsOutsideRange.map(event => event.date), ...blocksOutsideRange.map(existingBlock => existingBlock.date)])]
  const [eventsOnOtherDates, blocksOnOtherDates] = otherDates.length
    ? await Promise.all([
        db.select(eventColumns).from(calendarEvent).where(inArray(calendarEvent.date, otherDates)),
        db.select(blockColumns).from(block).where(inArray(block.date, otherDates)),
      ])
    : [[], []]

  const events = [...eventsInRange, ...eventsOnOtherDates]
  const existing = [...blocksInRange, ...blocksOnOtherDates]

  const { create, update, remove, conflicts } = placeCalendarEvents({
    events,
    existing,
    exceptions: new Set(exceptions.map(e => e.key)),
    today: today(),
  })

  if (create.length || update.length || remove.length) {
    await db.transaction(async (tx) => {
      if (remove.length) await tx.delete(block).where(inArray(block.id, remove))
      for (const change of update) {
        await tx.update(block).set({ date: change.date, start: change.start, end: change.end, note: change.title }).where(eq(block.id, change.id))
      }
      if (create.length) {
        await tx.insert(block).values(create.map((e) => {
          const assignment = resolveCalendarAssignment(e, seriesAssignmentMap, accounts, defaultAccountId)
          return {
            date: e.date,
            start: e.start,
            end: e.end,
            kind: 'work' as const,
            status: 'planned' as const,
            taskId: assignment.taskId,
            accountId: assignment.accountId,
            note: e.title,
            calendarKey: e.key,
          }
        })).onConflictDoNothing()
      }
    })
  }

  return { conflicts: conflicts.filter(conflict => conflict.date >= from && conflict.date <= to) }
}
