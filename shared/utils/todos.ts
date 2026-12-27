import { z } from 'zod'
import type { BlockKind } from './blocks'
import type { TargetSettings } from './target'
import { dayInfo } from './target'
import type { IsoDate } from './time'
import { addDays, daysBetween, toIsoDate } from './time'

export type TodoKind = 'reminder' | 'waiting_for'

export const TODO_KINDS: { kind: TodoKind, title: string, singular: string }[] = [
  { kind: 'reminder', title: 'Todos', singular: 'Todo' },
  { kind: 'waiting_for', title: 'Warten auf', singular: 'Warten auf' },
]

export type TodoHorizon = 'near' | 'long'

export const LONG_TERM_LEAD_DAYS = 7

/** Default interval for "followed up" */
export const FOLLOW_UP_WORKDAYS = 3

export const TODO_TEXT_MAX_LENGTH = 1000

export const todoCommentSchema = z.string().trim().max(280).nullable().transform(value => value || null)

export const TASK_GROUP_LIMIT = 6

export interface TodoBasis {
  id: number
  kind: TodoKind
  horizon?: TodoHorizon | null
  sortOrder: number
  followUpDate?: IsoDate | null
  dueDate?: IsoDate | null
  doneAt?: string | null
  createdAt: string
}

export function effectiveHorizon(todo: Pick<TodoBasis, 'horizon' | 'dueDate'>, today: IsoDate): TodoHorizon | null {
  if (todo.horizon !== 'long') return todo.horizon ?? null
  if (!todo.dueDate) return 'long'
  return addDays(todo.dueDate, -LONG_TERM_LEAD_DAYS) <= today ? 'near' : 'long'
}

/** Next day that lies `workdayCount` regular workdays (excluding weekends/holidays) after the given date. */
export function addWorkdays(date: IsoDate, workdayCount: number, settings: TargetSettings): IsoDate {
  let d = date
  let carryover = workdayCount
  while (carryover > 0) {
    d = addDays(d, 1)
    if (dayInfo(d, undefined, settings).isWorkday) carryover--
  }
  return d
}

/** The date relevant for highlighting: follow-up (waiting-for) or due date (reminder). */
export function cutoffDate(todo: Pick<TodoBasis, 'kind' | 'followUpDate' | 'dueDate'>): IsoDate | null {
  if (todo.kind === 'waiting_for') return todo.followUpDate ?? null
  if (todo.kind === 'reminder') return todo.dueDate ?? null
  return null
}

export function isDue(todo: Pick<TodoBasis, 'kind' | 'followUpDate' | 'dueDate'>, today: IsoDate): boolean {
  const day = cutoffDate(todo)
  return day !== null && day <= today
}

/** Age in whole days since creation ("for 5 days"). The creation timestamp is an ISO timestamp (UTC). */
export function daysSince(createdAt: string, today: IsoDate): number {
  return Math.max(0, daysBetween(toIsoDate(new Date(createdAt)), today))
}

export function ageText(days: number): string {
  if (days === 0) return 'seit heute'
  if (days === 1) return 'seit gestern'
  return `seit ${days} Tagen`
}

/**
 * Display order: due/overdue first (oldest cutoff on top), then manual ordering.
 * Waiting-for items are highlighted and listed on top from the follow-up date.
 */
export function sortTodos<T extends TodoBasis>(todos: T[], today: IsoDate): T[] {
  return [...todos].sort((a, b) => {
    const fa = isDue(a, today)
    const fb = isDue(b, today)
    if (fa !== fb) return fa ? -1 : 1
    if (fa && fb) {
      const diff = cutoffDate(a)!.localeCompare(cutoffDate(b)!)
      if (diff) return diff
    }
    return a.sortOrder - b.sortOrder || a.id - b.id
  })
}

export interface CurrentTaskBlock {
  start: number
  end: number
  kind: BlockKind
  taskId: number | null
}

export function currentTaskId(blocks: CurrentTaskBlock[], nowMinute: number): number | null {
  const workBlocks = blocks.filter((b): b is CurrentTaskBlock & { taskId: number } => b.kind === 'work' && b.taskId !== null)
  const containing = workBlocks.find(b => b.start <= nowMinute && nowMinute < b.end)
  if (containing) return containing.taskId

  const ended = workBlocks.filter(b => b.end <= nowMinute)
  if (!ended.length) return null
  return ended.reduce((latest, b) => (b.end > latest.end ? b : latest)).taskId
}

export interface GroupableTodo extends TodoBasis {
  taskId: number | null
}

export function isOpenTaskTodo<T extends GroupableTodo>(todo: T): boolean {
  return todo.kind === 'reminder' && todo.doneAt == null && todo.taskId !== null
}

export function plannedTaskIds(plan: { taskId: number | null }[]): number[] {
  return [...new Set(plan.flatMap(block => (block.taskId === null ? [] : [block.taskId])))]
}

export function openTodosByPlannedTask<T extends GroupableTodo>(taskIds: number[], todos: T[], today: IsoDate): { taskId: number, todos: T[] }[] {
  return taskIds.map(taskId => ({
    taskId,
    todos: sortTodos(todos.filter(todo => isOpenTaskTodo(todo) && todo.taskId === taskId && effectiveHorizon(todo, today) !== 'long'), today),
  }))
}

export interface TaskTodoGroup<T> {
  taskId: number
  current: boolean
  todos: T[]
  moreCount: number
}

export interface TodayTodoGroups<T> {
  groups: TaskTodoGroup<T>[]
  loose: T[]
  looseLongCount: number
}

export function groupTodosForToday<T extends GroupableTodo>(input: {
  todos: T[]
  blocks: CurrentTaskBlock[]
  currentTaskId: number | null
  addedToTaskIds?: number[]
  today: IsoDate
}): TodayTodoGroups<T> {
  const { todos, blocks, today } = input
  const planned = plannedTaskIds(blocks.filter(block => block.kind === 'work').sort((a, b) => a.start - b.start))
  const leading = input.currentTaskId === null ? planned : [...new Set([input.currentTaskId, ...planned])]
  const added = (input.addedToTaskIds ?? []).filter(taskId => !leading.includes(taskId))
  const dueElsewhere = sortTodos(todos.filter(todo => isOpenTaskTodo(todo) && !leading.includes(todo.taskId!) && !added.includes(todo.taskId!) && isDue(todo, today)), today)

  const toGroup = (taskId: number, taskTodos: T[]): TaskTodoGroup<T> => ({
    taskId,
    current: taskId === input.currentTaskId,
    todos: taskTodos.slice(0, TASK_GROUP_LIMIT),
    moreCount: Math.max(0, taskTodos.length - TASK_GROUP_LIMIT),
  })

  const groups = [
    ...openTodosByPlannedTask(leading, todos, today)
      .filter(group => group.taskId === input.currentTaskId || group.todos.length)
      .map(group => toGroup(group.taskId, group.todos)),
    ...openTodosByPlannedTask(added, todos, today)
      .filter(group => group.todos.length)
      .map(group => toGroup(group.taskId, group.todos)),
    ...[...new Set(dueElsewhere.map(todo => todo.taskId!))].map(taskId => toGroup(taskId, dueElsewhere.filter(todo => todo.taskId === taskId))),
  ]

  const loose = sortTodos(todos.filter(todo => todo.kind === 'reminder' && todo.doneAt == null && todo.taskId === null), today)
  return {
    groups,
    loose: loose.filter(todo => effectiveHorizon(todo, today) !== 'long'),
    looseLongCount: loose.filter(todo => effectiveHorizon(todo, today) === 'long').length,
  }
}
