import type { TargetSettings, DayEntry, DayType } from './target'
import { dayInfo } from './target'
import type { IsoDate } from './time'
import { addDays, isoToBerlinMinutes, weekday } from './time'
import type { TodoBasis } from './todos'
import { cutoffDate, isDue, sortTodos } from './todos'

const UPCOMING_DAYS_SAFETY_LIMIT = 365

const LAST_WORKDAY_LOOKBACK_DAYS = 31

/**
 * The last working day before `today`: the latest day before it that is a regular workday
 * and not a full absence (vacation, sick, flex day); half vacation and work count.
 */
export function lastWorkday(today: IsoDate, dayEntries: Record<IsoDate, DayEntry>, settings: TargetSettings, lookbackDays = LAST_WORKDAY_LOOKBACK_DAYS): IsoDate | null {
  for (let i = 1; i <= lookbackDays; i++) {
    const date = addDays(today, -i)
    const info = dayInfo(date, dayEntries[date], settings)
    if (info.isWorkday && info.type !== 'vacation' && info.type !== 'sick' && info.type !== 'flex_day') return date
  }
  return null
}

/** Minimal block view for "Gestern": only what decides which row it belongs to and when. */
export interface DailyYesterdayBlockBasis {
  date: IsoDate
  start: number
  kind: 'work' | 'break'
  taskId: number | null
  accountId: number | null
}

export interface DailyYesterdayStepBasis {
  taskId: number
  text: string
  doneAt: string | null
  comment: string | null
}

export interface DailyYesterdayLogEntryBasis {
  taskId: number
  text: string
  createdAt: string
}

export interface DailyTaskBasis {
  id: number
  key: string | null
  title: string
  accountId: number
  closedAt: string | null
}

export interface DailyAccountBasis {
  id: number
  name: string
  color: string
}

export interface DailyYesterdayItem {
  kind: 'step' | 'logEntry'
  time: string
  text: string
  comment?: string | null
}

export interface DailyYesterdayRow {
  kind: 'task' | 'account'
  id: number
  key: string | null
  title: string
  accountColor: string
  closed: boolean
  items: DailyYesterdayItem[]
}

export interface BuildYesterdayInput {
  date: IsoDate
  blocks: DailyYesterdayBlockBasis[]
  steps: DailyYesterdayStepBasis[]
  logEntries: DailyYesterdayLogEntryBasis[]
  closedTasks: DailyTaskBasis[]
  tasks: DailyTaskBasis[]
  accounts: DailyAccountBasis[]
}

interface YesterdayRowBuild {
  kind: 'task' | 'account'
  id: number
  firstActivity: number
  items: DailyYesterdayItem[]
  closed: boolean
}

/**
 * "Gestern": one row per task (or per account for a work block booked directly on it) with any
 * activity that day, ordered by the first activity (block start or timestamp); within a row, done
 * steps and log entries in time order. `toDay` maps a timestamp to its Berlin calendar day.
 */
export function buildYesterday(input: BuildYesterdayInput, toDay: (timestamp: string) => IsoDate): DailyYesterdayRow[] {
  const rows = new Map<string, YesterdayRowBuild>()

  function ensure(kind: 'task' | 'account', id: number, activity: number): YesterdayRowBuild {
    const key = `${kind}:${id}`
    const existing = rows.get(key)
    if (existing) {
      existing.firstActivity = Math.min(existing.firstActivity, activity)
      return existing
    }
    const created: YesterdayRowBuild = { kind, id, firstActivity: activity, items: [], closed: false }
    rows.set(key, created)
    return created
  }

  for (const block of input.blocks) {
    if (block.date !== input.date || block.kind !== 'work') continue
    if (block.taskId !== null) ensure('task', block.taskId, block.start)
    else if (block.accountId !== null) ensure('account', block.accountId, block.start)
  }

  for (const step of input.steps) {
    if (step.doneAt === null || toDay(step.doneAt) !== input.date) continue
    const row = ensure('task', step.taskId, isoToBerlinMinutes(step.doneAt))
    row.items.push({ kind: 'step', time: step.doneAt, text: step.text, comment: step.comment })
  }

  for (const entry of input.logEntries) {
    if (toDay(entry.createdAt) !== input.date) continue
    const row = ensure('task', entry.taskId, isoToBerlinMinutes(entry.createdAt))
    row.items.push({ kind: 'logEntry', time: entry.createdAt, text: entry.text })
  }

  for (const task of input.closedTasks) {
    if (task.closedAt === null || toDay(task.closedAt) !== input.date) continue
    ensure('task', task.id, isoToBerlinMinutes(task.closedAt)).closed = true
  }

  const taskById = new Map(input.tasks.map(t => [t.id, t]))
  const accountById = new Map(input.accounts.map(a => [a.id, a]))

  return [...rows.values()]
    .sort((a, b) => a.firstActivity - b.firstActivity)
    .flatMap((row): DailyYesterdayRow[] => {
      const items = [...row.items].sort((a, b) => a.time.localeCompare(b.time))
      if (row.kind === 'account') {
        const account = accountById.get(row.id)
        return account ? [{ kind: 'account', id: account.id, key: null, title: account.name, accountColor: account.color, closed: false, items }] : []
      }
      const task = taskById.get(row.id)
      if (!task) return []
      const account = accountById.get(task.accountId)
      return [{ kind: 'task', id: task.id, key: task.key, title: task.title, accountColor: account?.color ?? '', closed: row.closed, items }]
    })
}

/** Block view for "Heute → Plan" and "Offene Schritte" - same shape as `GET /api/blocks` rows. */
export interface DailyPlanBlockBasis {
  id: number
  start: number
  kind: 'work' | 'break'
  status: 'planned' | 'booked'
  taskId: number | null
  accountId: number | null
  note: string | null
  calendarKey: string | null
  templateName: string | null
  taskKey: string | null
  taskTitle: string | null
  accountName: string | null
  accountColor: string | null
}

export interface DailyPlanRow extends DailyPlanBlockBasis {
  isCalendar: boolean
}

/** "Heute → Plan": work blocks (planned and booked) by start time; breaks left out. */
export function buildTodayPlan(blocks: DailyPlanBlockBasis[]): DailyPlanRow[] {
  return blocks
    .filter(b => b.kind === 'work')
    .sort((a, b) => a.start - b.start)
    .map(b => ({ ...b, isCalendar: b.calendarKey !== null }))
}

export interface DailyOpenStepBasis {
  id: number
  taskId: number
  text: string
  doneAt: string | null
}

export interface DailyOpenStepsGroup {
  taskId: number
  taskKey: string | null
  taskTitle: string
  steps: { id: number, text: string }[]
  moreCount: number
}

/**
 * "Heute → Offene Schritte": open steps of every task with a work block today, tasks in plan
 * order, steps in stored order, at most `maxPerTask` per task plus the remaining count.
 */
export function openStepsByPlan(
  input: { plan: Pick<DailyPlanRow, 'taskId' | 'taskKey' | 'taskTitle'>[], steps: DailyOpenStepBasis[] },
  maxPerTask = 5,
): DailyOpenStepsGroup[] {
  const seen = new Set<number>()
  const groups: DailyOpenStepsGroup[] = []
  for (const block of input.plan) {
    if (block.taskId === null || seen.has(block.taskId)) continue
    seen.add(block.taskId)
    const openSteps = input.steps.filter(s => s.taskId === block.taskId && s.doneAt === null)
    if (!openSteps.length) continue
    groups.push({
      taskId: block.taskId,
      taskKey: block.taskKey,
      taskTitle: block.taskTitle ?? '',
      steps: openSteps.slice(0, maxPerTask).map(s => ({ id: s.id, text: s.text })),
      moreCount: Math.max(0, openSteps.length - maxPerTask),
    })
  }
  return groups
}

/** "Heute → Erinnerungen & Warten auf": open todos that are due today or overdue, in display order. */
export function dueTodos<T extends TodoBasis>(todos: T[], today: IsoDate): T[] {
  return sortTodos(todos.filter(t => t.doneAt === null && isDue(t, today)), today)
}

/** '2026-12-21' -> 'Daily 21.12.' */
export function dailyNoteTitle(date: IsoDate): string {
  const [, month, day] = date.split('-')
  return `Daily ${Number(day)}.${Number(month)}.`
}

/** The next `count` dates after `today` whose weekday is a configured workday (holidays included). */
export function upcomingDays(today: IsoDate, settings: TargetSettings, count = 7): IsoDate[] {
  const days: IsoDate[] = []
  let date = today
  for (let i = 0; days.length < count && i < UPCOMING_DAYS_SAFETY_LIMIT; i++) {
    date = addDays(date, 1)
    if (settings.workdays.includes(weekday(date))) days.push(date)
  }
  return days
}

export type DailyUpcomingAbsence = Exclude<DayType, 'work'>

export interface DailyUpcomingMeeting {
  start: number
  end: number
  title: string
}

export interface DailyUpcomingDay<T = TodoBasis> {
  date: IsoDate
  holiday: string | null
  absence: DailyUpcomingAbsence | null
  meetings: DailyUpcomingMeeting[]
  todos: T[]
}

export interface DailyUpcomingEventBasis {
  date: IsoDate
  start: number
  end: number
  title: string
}

export interface BuildUpcomingInput<T extends TodoBasis> {
  today: IsoDate
  days: IsoDate[]
  dayEntries: Record<IsoDate, DayEntry>
  settings: TargetSettings
  events: DailyUpcomingEventBasis[]
  todos: T[]
}

/**
 * "Kommende Tage": one entry per `days` date with holiday/absence (holiday wins; `work` -> null),
 * the day's calendar meetings sorted by start, and the open todos due that day. A todo is bucketed
 * by `cutoffDate()` into the first `days` entry on or after its cutoff; todos due today or earlier,
 * undated, or past the last shown day are left out.
 */
export function buildUpcoming<T extends TodoBasis>(input: BuildUpcomingInput<T>): DailyUpcomingDay<T>[] {
  const { today, days, dayEntries, settings, events, todos } = input
  const lastDay = days[days.length - 1]

  const buckets = new Map<IsoDate, T[]>(days.map(date => [date, []]))
  if (lastDay !== undefined) {
    for (const todoItem of todos) {
      const cutoff = cutoffDate(todoItem)
      if (todoItem.doneAt !== null || cutoff === null || isDue(todoItem, today) || cutoff > lastDay) continue
      const bucketDate = days.find(date => date >= cutoff)
      if (bucketDate !== undefined) buckets.get(bucketDate)!.push(todoItem)
    }
  }

  return days.map((date) => {
    const info = dayInfo(date, dayEntries[date], settings)
    const holiday = info.holiday ?? null
    const absence = holiday || info.type === 'work' ? null : info.type

    return {
      date,
      holiday,
      absence,
      meetings: events
        .filter(event => event.date === date)
        .sort((a, b) => a.start - b.start)
        .map(({ start, end, title }) => ({ start, end, title })),
      todos: sortTodos(buckets.get(date) ?? [], today),
    }
  })
}
