import type { EntryCategory } from './entries'
import type { TargetSettings, DayEntry, DayType } from './target'
import { dayInfo } from './target'
import type { IsoDate } from './time'
import { addDays, isoToBerlinMinutes, weekday } from './time'
import type { TodoBasis } from './todos'
import { cutoffDate, isDue, openTodosByPlannedTask, plannedTaskIds, sortTodos } from './todos'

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

export interface DailyYesterdayTodoBasis {
  taskId: number | null
  text: string
  doneAt: string | null
  comment: string | null
}

export interface DailyYesterdayEntryBasis {
  taskId: number | null
  category: EntryCategory | null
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

export type DailyYesterdayItem
  = | { kind: 'todo', time: string, text: string, comment: string | null }
    | { kind: 'entry', time: string, text: string, category: EntryCategory | null }

export interface DailyYesterdayRow {
  kind: 'task' | 'account' | 'loose'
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
  todos: DailyYesterdayTodoBasis[]
  entries: DailyYesterdayEntryBasis[]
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
 * todos and entries in time order. Done todos and entries without a task form a last row. `toDay` maps a timestamp to its Berlin calendar day.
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

  const looseItems: DailyYesterdayItem[] = []
  for (const todo of input.todos) {
    if (todo.doneAt === null || toDay(todo.doneAt) !== input.date) continue
    const item: DailyYesterdayItem = { kind: 'todo', time: todo.doneAt, text: todo.text, comment: todo.comment }
    if (todo.taskId === null) looseItems.push(item)
    else ensure('task', todo.taskId, isoToBerlinMinutes(todo.doneAt)).items.push(item)
  }

  for (const entry of input.entries) {
    if (toDay(entry.createdAt) !== input.date) continue
    const item: DailyYesterdayItem = { kind: 'entry', time: entry.createdAt, text: entry.text, category: entry.category }
    if (entry.taskId === null) looseItems.push(item)
    else ensure('task', entry.taskId, isoToBerlinMinutes(entry.createdAt)).items.push(item)
  }

  for (const task of input.closedTasks) {
    if (task.closedAt === null || toDay(task.closedAt) !== input.date) continue
    ensure('task', task.id, isoToBerlinMinutes(task.closedAt)).closed = true
  }

  const taskById = new Map(input.tasks.map(t => [t.id, t]))
  const accountById = new Map(input.accounts.map(a => [a.id, a]))

  const looseRows: DailyYesterdayRow[] = looseItems.length
    ? [{ kind: 'loose', id: 0, key: null, title: 'Ohne Aufgabe', accountColor: '', closed: false, items: looseItems.sort((a, b) => a.time.localeCompare(b.time)) }]
    : []

  const assignedRows = [...rows.values()]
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
  return [...assignedRows, ...looseRows]
}

/** Block view for "Heute → Plan" and "Offene Todos" - same shape as `GET /api/blocks` rows. */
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

export interface DailyOpenTodosGroup<T = TodoBasis> {
  taskId: number
  taskKey: string | null
  taskTitle: string
  todos: T[]
  moreCount: number
}

/**
 * "Heute → Offene Todos": open todos of every task with a work block today, tasks in plan
 * order, at most `maxPerTask` per task plus the remaining count.
 * A task with a key is listed even without open todos.
 */
export function openTodoGroups<T extends TodoBasis & { taskId: number | null }>(
  input: { plan: Pick<DailyPlanRow, 'taskId' | 'taskKey' | 'taskTitle'>[], todos: T[], today: IsoDate },
  maxPerTask = 5,
): DailyOpenTodosGroup<T>[] {
  return openTodosByPlannedTask(plannedTaskIds(input.plan), input.todos, input.today).flatMap((group) => {
    const block = input.plan.find(entry => entry.taskId === group.taskId)!
    if (!group.todos.length && !block.taskKey) return []
    return [{
      taskId: group.taskId,
      taskKey: block.taskKey,
      taskTitle: block.taskTitle ?? '',
      todos: group.todos.slice(0, maxPerTask),
      moreCount: Math.max(0, group.todos.length - maxPerTask),
    }]
  })
}

/**
 * "Heute → Fällig & Warten auf": open items that are due today or overdue, in display order,
 * without todos of a task that already has its own group above.
 */
export function dueTodos<T extends TodoBasis & { taskId?: number | null }>(todos: T[], today: IsoDate, groupedTaskIds: number[] = []): T[] {
  return sortTodos(todos.filter(t => t.doneAt === null && isDue(t, today)
    && !(t.kind === 'reminder' && t.taskId != null && groupedTaskIds.includes(t.taskId))), today)
}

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
