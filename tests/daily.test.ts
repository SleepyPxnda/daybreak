import { describe, expect, it } from 'vitest'
import { buildTodayPlan, buildUpcoming, buildYesterday, dueTodos, lastWorkday, openTodoGroups, upcomingDays } from '../shared/utils/daily'
import type { DailyPlanBlockBasis, DailyUpcomingEventBasis } from '../shared/utils/daily'
import { isoToBerlinDay } from '../shared/utils/time'
import { entriesOfDay } from '../shared/utils/entries'
import type { TodoBasis } from '../shared/utils/todos'

const settings = { targetPerDayMin: 480, workdays: [1, 2, 3, 4, 5], federalState: 'BW' }

describe('lastWorkday', () => {
  it('Monday after a normal week -> Friday', () => {
    expect(lastWorkday('2026-06-08', {}, settings)).toBe('2026-06-05')
  })

  it('skips a holiday: Tuesday after Easter Monday -> Thursday before Good Friday', () => {
    expect(lastWorkday('2026-04-07', {}, settings)).toBe('2026-04-02')
  })

  it('skips a full-day absence: Monday after a Friday vacation -> Thursday', () => {
    const days = { '2026-07-03': { date: '2026-07-03', type: 'vacation' as const } }
    expect(lastWorkday('2026-07-06', days, settings)).toBe('2026-07-02')
  })

  it('a half vacation day counts', () => {
    const days = { '2026-07-03': { date: '2026-07-03', type: 'half_vacation' as const } }
    expect(lastWorkday('2026-07-06', days, settings)).toBe('2026-07-03')
  })

  it('no workday within the lookback -> null', () => {
    const noWorkdays = { ...settings, workdays: [] }
    expect(lastWorkday('2026-07-06', {}, noWorkdays)).toBeNull()
  })
})

describe('buildYesterday', () => {
  it('merges block, steps, entries and a close of the same task into one row in time order; an account-only block is its own row, ordered by first activity', () => {
    const rows = buildYesterday({
      date: '2026-12-18',
      blocks: [
        { date: '2026-12-18', start: 540, kind: 'work', taskId: 1, accountId: null },
        { date: '2026-12-18', start: 600, kind: 'work', taskId: null, accountId: 2 },
        { date: '2026-12-17', start: 300, kind: 'work', taskId: 9, accountId: null },
      ],
      todos: [
        { taskId: 1, text: 'Step A', doneAt: '2026-12-17T23:30:00.000Z', comment: 'c1' }, // 00:30 Berlin -> 18.12.
        { taskId: 1, text: 'Step B', doneAt: '2026-12-17T22:30:00.000Z', comment: null }, // 23:30 Berlin -> 17.12., excluded
      ],
      entries: [
        { taskId: 1, category: 'learned', text: 'Log 1', createdAt: '2026-12-18T10:00:00.000Z' },
      ],
      closedTasks: [
        { id: 1, key: 'T-1', title: 'Task One', accountId: 5, closedAt: '2026-12-18T12:00:00.000Z' },
      ],
      tasks: [
        { id: 1, key: 'T-1', title: 'Task One', accountId: 5, closedAt: '2026-12-18T12:00:00.000Z' },
        { id: 9, key: 'T-9', title: 'Task Nine', accountId: 5, closedAt: null },
      ],
      accounts: [
        { id: 5, name: 'Account Five', color: 'mint' },
        { id: 2, name: 'Account Two', color: 'sky' },
      ],
    }, isoToBerlinDay)

    expect(rows).toEqual([
      {
        kind: 'task',
        id: 1,
        key: 'T-1',
        title: 'Task One',
        accountColor: 'mint',
        closed: true,
        items: [
          { kind: 'todo', time: '2026-12-17T23:30:00.000Z', text: 'Step A', comment: 'c1' },
          { kind: 'entry', time: '2026-12-18T10:00:00.000Z', text: 'Log 1', category: 'learned' },
        ],
      },
      { kind: 'account', id: 2, key: null, title: 'Account Two', accountColor: 'sky', closed: false, items: [] },
    ])
  })
})

describe('buildTodayPlan', () => {
  const block = (part: Partial<DailyPlanBlockBasis>): DailyPlanBlockBasis => ({
    id: 0, start: 0, kind: 'work', status: 'booked', taskId: null, accountId: null, note: null,
    calendarKey: null, templateName: null, taskKey: null, taskTitle: null, accountName: null, accountColor: null, ...part,
  })

  it('leaves out breaks, sorts by start and keeps the calendar flag', () => {
    const plan = buildTodayPlan([
      block({ id: 1, start: 600, kind: 'break' }),
      block({ id: 2, start: 540, taskId: 1, taskKey: 'T-1', taskTitle: 'Task One' }),
      block({ id: 3, start: 900, accountId: 2, accountName: 'Account Two', calendarKey: 'uid1', note: 'Meeting' }),
    ])

    expect(plan.map(b => b.id)).toEqual([2, 3])
    expect(plan[0]!.isCalendar).toBe(false)
    expect(plan[1]!.isCalendar).toBe(true)
  })
})

describe('buildYesterday with loose todos', () => {
  it('lists done todos without a task in a last row "Ohne Aufgabe", in time order', () => {
    const rows = buildYesterday({
      date: '2026-12-18',
      blocks: [{ date: '2026-12-18', start: 1200, kind: 'work', taskId: 1, accountId: null }],
      todos: [
        { taskId: null, text: 'Later', doneAt: '2026-12-18T11:00:00.000Z', comment: null },
        { taskId: null, text: 'Earlier', doneAt: '2026-12-18T07:00:00.000Z', comment: null },
        { taskId: null, text: 'Other day', doneAt: '2026-12-16T07:00:00.000Z', comment: null },
      ],
      entries: [],
      closedTasks: [],
      tasks: [{ id: 1, key: 'T-1', title: 'Task One', accountId: 5, closedAt: null }],
      accounts: [{ id: 5, name: 'Account Five', color: 'mint' }],
    }, isoToBerlinDay)

    expect(rows.map(row => [row.kind, row.title, row.items.map(item => item.text)])).toEqual([
      ['task', 'Task One', []],
      ['loose', 'Ohne Aufgabe', ['Earlier', 'Later']],
    ])
  })
})

describe('buildYesterday with entries', () => {
  const task = { id: 1, key: 'T-1', title: 'Task One', accountId: 5, closedAt: null }
  const rows = buildYesterday({
    date: '2026-12-18',
    blocks: [],
    todos: [
      { taskId: 1, text: 'Todo 12:00', doneAt: '2026-12-18T11:00:00.000Z', comment: null },
      { taskId: null, text: 'Lose Todo 13:00', doneAt: '2026-12-18T12:00:00.000Z', comment: null },
    ],
    entries: [
      { taskId: 1, category: 'problem', text: 'Entry 13:00', createdAt: '2026-12-18T12:00:00.000Z' },
      { taskId: 1, category: null, text: 'Entry 09:00', createdAt: '2026-12-18T08:00:00.000Z' },
      { taskId: null, category: 'meeting', text: 'Lose Entry 10:00', createdAt: '2026-12-18T09:00:00.000Z' },
      { taskId: null, category: null, text: 'Heute', createdAt: '2026-12-18T23:30:00.000Z' },
    ],
    closedTasks: [],
    tasks: [task],
    accounts: [{ id: 5, name: 'Account Five', color: 'mint' }],
  }, isoToBerlinDay)

  it('merges entries and done todos of a task in time order and collects entries without a task in "Ohne Aufgabe"', () => {
    expect(rows.map(row => [row.title, row.items.map(item => item.text)])).toEqual([
      ['Task One', ['Entry 09:00', 'Todo 12:00', 'Entry 13:00']],
      ['Ohne Aufgabe', ['Lose Entry 10:00', 'Lose Todo 13:00']],
    ])
  })
})

describe('today\'s entries section', () => {
  it('lists only the entries of today, oldest first', () => {
    const entries = [
      { text: 'Nachmittag', createdAt: '2026-12-19T14:00:00.000Z' },
      { text: 'Gestern', createdAt: '2026-12-18T10:00:00.000Z' },
      { text: 'Kurz nach Mitternacht', createdAt: '2026-12-18T23:10:00.000Z' },
    ]
    expect(entriesOfDay(entries, '2026-12-19', isoToBerlinDay).map(entry => entry.text)).toEqual(['Kurz nach Mitternacht', 'Nachmittag'])
  })
})

const openTodo = (id: number, taskId: number | null, extra: Partial<TodoBasis> = {}) => ({
  id, taskId, kind: 'reminder' as const, horizon: 'near' as const, sortOrder: id, dueDate: null, doneAt: null, createdAt: '2026-12-01T00:00:00.000Z', ...extra,
})

describe('openTodoGroups', () => {
  const today = '2026-12-18'

  it('plan order, stored order, done todos excluded, task listed once', () => {
    const plan = [
      { taskId: 1, taskKey: 'T-1', taskTitle: 'Task One' },
      { taskId: 1, taskKey: 'T-1', taskTitle: 'Task One' },
      { taskId: 2, taskKey: null, taskTitle: 'Task Two' },
    ]
    const todos = [openTodo(3, 1), openTodo(1, 1), openTodo(2, 1, { doneAt: '2026-12-18T10:00:00.000Z' }), openTodo(4, 2)]

    const groups = openTodoGroups({ plan, todos, today })

    expect(groups.map(group => [group.taskId, group.todos.map(todo => todo.id)])).toEqual([[1, [1, 3]], [2, [4]]])
  })

  it('keeps a keyed task without open todos as an empty group and leaves out an unkeyed one', () => {
    const plan = [
      { taskId: 1, taskKey: 'T-1', taskTitle: 'Task One' },
      { taskId: 2, taskKey: null, taskTitle: 'Daily' },
    ]
    expect(openTodoGroups({ plan, todos: [], today })).toEqual([{ taskId: 1, taskKey: 'T-1', taskTitle: 'Task One', todos: [], moreCount: 0 }])
  })

  it('reports the remaining count beyond the per-task maximum', () => {
    const plan = [{ taskId: 1, taskKey: 'T-1', taskTitle: 'Task One' }]
    const todos = Array.from({ length: 7 }, (_, index) => openTodo(index + 1, 1))
    const [group] = openTodoGroups({ plan, todos, today })
    expect(group!.todos).toHaveLength(5)
    expect(group!.moreCount).toBe(2)
  })
})

describe('dueTodos', () => {
  const base: TodoBasis = { id: 0, kind: 'reminder', sortOrder: 0, doneAt: null, createdAt: '2026-12-01T00:00:00.000Z' }

  it('includes due today and overdue, excludes future, undated and done, sorted like sortTodos', () => {
    const todos: TodoBasis[] = [
      { ...base, id: 1, dueDate: '2026-12-10' }, // overdue
      { ...base, id: 2, dueDate: '2026-12-18' }, // due today
      { ...base, id: 3, dueDate: '2026-12-20' }, // future
      { ...base, id: 4, dueDate: null }, // undated
      { ...base, id: 5, dueDate: '2026-12-10', doneAt: '2026-12-11T00:00:00.000Z' }, // done
    ]
    expect(dueTodos(todos, '2026-12-18').map(t => t.id)).toEqual([1, 2])
  })

  it('leaves out todos of a task that already has a group, but keeps its waiting-for items', () => {
    const due = { dueDate: '2026-12-10' }
    const todos = [
      openTodo(1, 1, due),
      openTodo(2, 2, due),
      openTodo(3, null, due),
      { ...openTodo(4, 1), kind: 'waiting_for' as const, followUpDate: '2026-12-10' },
    ]
    expect(dueTodos(todos, '2026-12-18', [1]).map(t => t.id)).toEqual([2, 3, 4])
  })
})

describe('upcomingDays', () => {
  it('the next 7 workdays after a Monday, weekend skipped', () => {
    expect(upcomingDays('2026-12-21', settings)).toEqual([
      '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-28', '2026-12-29', '2026-12-30',
    ])
  })

  it('the next 7 workdays after a Friday, weekend skipped', () => {
    expect(upcomingDays('2026-12-18', settings)).toEqual([
      '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-28', '2026-12-29',
    ])
  })

  it('custom workdays skip Friday too', () => {
    const monThu = { ...settings, workdays: [1, 2, 3, 4] }
    expect(upcomingDays('2026-12-21', monThu)).toEqual([
      '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31',
    ])
  })

  it('a holiday stays in the list', () => {
    expect(upcomingDays('2026-12-21', settings)).toContain('2026-12-25')
  })
})

describe('buildUpcoming', () => {
  const todo = (part: Partial<TodoBasis>): TodoBasis => ({
    id: 0, kind: 'reminder', sortOrder: 0, doneAt: null, createdAt: '2026-12-01T00:00:00.000Z', ...part,
  })
  const days = upcomingDays('2026-12-21', settings)

  it('holiday wins over a stored absence; absence types map to "absence"; work maps to null', () => {
    const dayEntries = {
      '2026-12-25': { date: '2026-12-25', type: 'vacation' as const },
      '2026-12-22': { date: '2026-12-22', type: 'half_vacation' as const },
      '2026-12-23': { date: '2026-12-23', type: 'flex_day' as const },
      '2026-12-24': { date: '2026-12-24', type: 'sick' as const },
      '2026-12-28': { date: '2026-12-28', type: 'work' as const },
    }
    const result = buildUpcoming({ today: '2026-12-21', days, dayEntries, settings, events: [], todos: [] })
    expect(result.find(d => d.date === '2026-12-25')).toMatchObject({ holiday: '1. Weihnachtstag', absence: null })
    expect(result.find(d => d.date === '2026-12-22')).toMatchObject({ holiday: null, absence: 'half_vacation' })
    expect(result.find(d => d.date === '2026-12-23')).toMatchObject({ holiday: null, absence: 'flex_day' })
    expect(result.find(d => d.date === '2026-12-24')).toMatchObject({ holiday: null, absence: 'sick' })
    expect(result.find(d => d.date === '2026-12-28')).toMatchObject({ holiday: null, absence: null })
  })

  it('sorts meetings of a day by start and ignores events of other dates', () => {
    const events: DailyUpcomingEventBasis[] = [
      { date: '2026-12-22', start: 900, end: 930, title: 'Later' },
      { date: '2026-12-22', start: 540, end: 570, title: 'Earlier' },
      { date: '2026-12-24', start: 600, end: 630, title: 'Other day' },
    ]
    const result = buildUpcoming({ today: '2026-12-21', days, dayEntries: {}, settings, events, todos: [] })
    expect(result.find(d => d.date === '2026-12-22')!.meetings.map(m => m.title)).toEqual(['Earlier', 'Later'])
    expect(result.find(d => d.date === '2026-12-23')!.meetings).toEqual([])
  })

  it('buckets a reminder due on a shown day, a waiting-for by follow-up date, a Saturday due date onto Monday, excludes overdue/today/past-window/done, orders by sortTodos', () => {
    const todos: TodoBasis[] = [
      todo({ id: 1, dueDate: '2026-12-23' }),
      todo({ id: 2, kind: 'waiting_for', followUpDate: '2026-12-23' }),
      todo({ id: 3, dueDate: '2026-12-26', sortOrder: 5 }),
      todo({ id: 4, dueDate: '2026-12-26', sortOrder: 1 }),
      todo({ id: 5, dueDate: '2026-12-21' }),
      todo({ id: 6, dueDate: '2026-12-18' }),
      todo({ id: 7, dueDate: '2027-01-10' }),
      todo({ id: 8, dueDate: null }),
      todo({ id: 9, dueDate: '2026-12-23', doneAt: '2026-12-20T00:00:00.000Z' }),
    ]
    const result = buildUpcoming({ today: '2026-12-21', days, dayEntries: {}, settings, events: [], todos })
    expect(result.find(d => d.date === '2026-12-23')!.todos.map(t => t.id)).toEqual([1, 2])
    expect(result.find(d => d.date === '2026-12-28')!.todos.map(t => t.id)).toEqual([4, 3])
  })

  it('with no calendar events every day has an empty meetings list', () => {
    const result = buildUpcoming({ today: '2026-12-21', days, dayEntries: {}, settings, events: [], todos: [] })
    expect(result.every(d => d.meetings.length === 0)).toBe(true)
  })
})
