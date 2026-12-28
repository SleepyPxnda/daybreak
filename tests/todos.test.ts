import { describe, expect, it } from 'vitest'
import { ageText, isDue, addWorkdays, effectiveHorizon, sortTodos, daysSince, currentTaskId, groupTodosForToday, todoCommentSchema } from '../shared/utils/todos'
import type { GroupableTodo, TodoBasis } from '../shared/utils/todos'

const E = { targetPerDayMin: 480, workdays: [1, 2, 3, 4, 5], federalState: 'BW' }

describe('addWorkdays', () => {
  it('skips weekends', () => {
    expect(addWorkdays('2026-09-28', 3, E)).toBe('2026-10-01') // Mon -> Thu
    expect(addWorkdays('2026-10-01', 3, E)).toBe('2026-10-06') // Thu -> Tue
  })

  it('skips holidays (BW)', () => {
    // Wed 3 June 2026 + 1 workday: Thu 4 June is Corpus Christi -> Fri 5 June
    expect(addWorkdays('2026-06-03', 1, E)).toBe('2026-06-05')
  })
})

describe('due date and age', () => {
  it('waiting: due from the follow-up date', () => {
    expect(isDue({ kind: 'waiting_for', followUpDate: '2026-09-28' }, '2026-09-28')).toBe(true)
    expect(isDue({ kind: 'waiting_for', followUpDate: '2026-09-29' }, '2026-09-28')).toBe(false)
    expect(isDue({ kind: 'waiting_for', followUpDate: null }, '2026-09-28')).toBe(false)
  })

  it('reminder: due from its due date', () => {
    expect(isDue({ kind: 'reminder', dueDate: '2026-09-27' }, '2026-09-28')).toBe(true)
  })

  it('age in days', () => {
    expect(daysSince('2026-09-23T10:00:00.000Z', '2026-09-28')).toBe(5)
    expect(ageText(5)).toBe('seit 5 Tagen')
    expect(ageText(1)).toBe('seit gestern')
    expect(ageText(0)).toBe('seit heute')
  })
})

describe('sortTodos', () => {
  const t = (id: number, sortOrder: number, followUpDate: string | null = null): TodoBasis =>
    ({ id, kind: 'waiting_for', sortOrder, followUpDate, createdAt: '2026-09-01T00:00:00Z' })

  it('due items on top (oldest cutoff date first), the rest by sort order', () => {
    const list = [t(1, 0), t(2, 1, '2026-09-27'), t(3, 2), t(4, 3, '2026-09-20'), t(5, 4, '2026-10-05')]
    expect(sortTodos(list, '2026-09-28').map(x => x.id)).toEqual([4, 2, 1, 3, 5])
  })
})

describe('effectiveHorizon', () => {
  it('near stays near', () => {
    expect(effectiveHorizon({ horizon: 'near', dueDate: null }, '2026-09-28')).toBe('near')
    expect(effectiveHorizon({ horizon: 'near', dueDate: '2026-12-01' }, '2026-09-28')).toBe('near')
  })

  it('long without a due date stays long', () => {
    expect(effectiveHorizon({ horizon: 'long', dueDate: null }, '2026-09-28')).toBe('long')
  })

  it('long with a due date counts as near from 7 days before, also overdue', () => {
    expect(effectiveHorizon({ horizon: 'long', dueDate: '2026-10-06' }, '2026-09-28')).toBe('long')
    expect(effectiveHorizon({ horizon: 'long', dueDate: '2026-10-05' }, '2026-09-28')).toBe('near')
    expect(effectiveHorizon({ horizon: 'long', dueDate: '2026-09-01' }, '2026-09-28')).toBe('near')
  })

  it('waiting-for (no horizon) has none', () => {
    expect(effectiveHorizon({ horizon: null, dueDate: null }, '2026-09-28')).toBe(null)
  })
})

describe('todoCommentSchema', () => {
  it('trims, maps empty to null, keeps null', () => {
    expect(todoCommentSchema.parse('  Erledigt  ')).toBe('Erledigt')
    expect(todoCommentSchema.parse('   ')).toBeNull()
    expect(todoCommentSchema.parse(null)).toBeNull()
  })

  it('rejects more than 280 characters', () => {
    expect(() => todoCommentSchema.parse('a'.repeat(281))).toThrow()
    expect(todoCommentSchema.parse('a'.repeat(280))).toHaveLength(280)
  })
})

describe('groupTodosForToday', () => {
  const today = '2026-12-18'
  const todo = (id: number, taskId: number | null, extra: Partial<GroupableTodo> = {}): GroupableTodo =>
    ({ id, taskId, kind: 'reminder', horizon: 'near', sortOrder: id, dueDate: null, doneAt: null, createdAt: '2026-12-01T00:00:00Z', ...extra })
  const work = (start: number, taskId: number | null) => ({ start, end: start + 60, kind: 'work' as const, taskId })
  const ids = (todos: GroupableTodo[]) => todos.map(entry => entry.id)

  it('orders current task, planned tasks in plan order, then unplanned tasks with due todos only', () => {
    const result = groupTodosForToday({
      today,
      currentTaskId: 2,
      blocks: [work(720, 3), work(540, 1), work(600, 2), work(800, 1), { start: 660, end: 720, kind: 'break', taskId: null }],
      todos: [todo(1, 1), todo(2, 2), todo(3, 3), todo(4, 4, { dueDate: '2026-12-17' }), todo(5, 4), todo(6, 5)],
    })
    expect(result.groups.map(group => [group.taskId, group.current, ids(group.todos)])).toEqual([
      [2, true, [2]],
      [1, false, [1]],
      [3, false, [3]],
      [4, false, [4]],
    ])
  })

  it('also lists an unplanned task a todo was just added to, without affecting other unplanned tasks', () => {
    const result = groupTodosForToday({
      today,
      currentTaskId: null,
      addedToTaskIds: [4],
      blocks: [],
      todos: [todo(1, 4), todo(2, 5)],
    })
    expect(result.groups.map(group => [group.taskId, ids(group.todos)])).toEqual([[4, [1]]])
  })

  it('shows the current task without todos, but no other empty task', () => {
    const result = groupTodosForToday({ today, currentTaskId: 1, blocks: [work(540, 1), work(600, 2)], todos: [] })
    expect(result.groups).toEqual([{ taskId: 1, current: true, todos: [], moreCount: 0 }])
  })

  it('hides long-term todos of current and planned tasks until they are near', () => {
    const result = groupTodosForToday({
      today,
      currentTaskId: 1,
      blocks: [work(540, 1)],
      todos: [todo(1, 1, { horizon: 'long' }), todo(2, 1, { horizon: 'long', dueDate: '2026-12-20' })],
    })
    expect(ids(result.groups[0]!.todos)).toEqual([2])
  })

  it('limits a task group to six, due ones first, and counts the rest', () => {
    const todos = Array.from({ length: 8 }, (_, index) => todo(index + 1, 1))
    todos[7] = todo(8, 1, { dueDate: today })
    const [group] = groupTodosForToday({ today, currentTaskId: 1, blocks: [], todos }).groups
    expect(ids(group!.todos)).toEqual([8, 1, 2, 3, 4, 5])
    expect(group!.moreCount).toBe(2)
  })

  it('lists todos without a task as loose, account-only ones included, and counts long-term ones', () => {
    const result = groupTodosForToday({
      today,
      currentTaskId: null,
      blocks: [],
      todos: [
        todo(1, null),
        { ...todo(2, null), accountId: 7 } as GroupableTodo,
        todo(3, null, { horizon: 'long' }),
        todo(4, null, { kind: 'waiting_for', horizon: null }),
        todo(5, null, { doneAt: '2026-12-17T10:00:00Z' }),
      ],
    })
    expect(result.groups).toEqual([])
    expect(ids(result.loose)).toEqual([1, 2])
    expect(result.looseLongCount).toBe(1)
  })
})

describe('currentTaskId', () => {
  it('picks the work block containing now, booked or planned', () => {
    const blocks = [
      { start: 540, end: 600, kind: 'work' as const, status: 'booked' as const, taskId: 1 },
      { start: 600, end: 660, kind: 'work' as const, status: 'planned' as const, taskId: 2 },
    ]
    expect(currentTaskId(blocks, 570)).toBe(1)
    expect(currentTaskId(blocks, 630)).toBe(2)
  })

  it('ignores breaks and blocks without a task', () => {
    const blocks = [
      { start: 540, end: 600, kind: 'break' as const, status: 'booked' as const, taskId: null },
      { start: 540, end: 600, kind: 'work' as const, status: 'booked' as const, taskId: null },
    ]
    expect(currentTaskId(blocks, 570)).toBeNull()
  })

  it('falls back to the latest work block that already ended before now', () => {
    const blocks = [
      { start: 480, end: 540, kind: 'work' as const, status: 'booked' as const, taskId: 1 },
      { start: 600, end: 660, kind: 'work' as const, status: 'booked' as const, taskId: 2 },
    ]
    expect(currentTaskId(blocks, 700)).toBe(2)
  })

  it('returns null without a containing or ended work block', () => {
    const blocks = [{ start: 600, end: 660, kind: 'work' as const, status: 'booked' as const, taskId: 1 }]
    expect(currentTaskId(blocks, 500)).toBeNull()
  })
})
