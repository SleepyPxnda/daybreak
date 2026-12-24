import { describe, expect, it } from 'vitest'
import { buildTodayPlan, buildUpcoming, buildYesterday, dailyNoteTitle, dueTodos, lastWorkday, openStepsByPlan, upcomingDays } from '../shared/utils/daily'
import type { DailyPlanBlockBasis, DailyUpcomingEventBasis } from '../shared/utils/daily'
import { isoToBerlinDay } from '../shared/utils/time'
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
  it('merges block, steps, log entries and a close of the same task into one row in time order; an account-only block is its own row, ordered by first activity', () => {
    const rows = buildYesterday({
      date: '2026-12-18',
      blocks: [
        { date: '2026-12-18', start: 540, kind: 'work', taskId: 1, accountId: null },
        { date: '2026-12-18', start: 600, kind: 'work', taskId: null, accountId: 2 },
        { date: '2026-12-17', start: 300, kind: 'work', taskId: 9, accountId: null },
      ],
      steps: [
        { taskId: 1, text: 'Step A', doneAt: '2026-12-17T23:30:00.000Z', comment: 'c1' }, // 00:30 Berlin -> 18.12.
        { taskId: 1, text: 'Step B', doneAt: '2026-12-17T22:30:00.000Z', comment: null }, // 23:30 Berlin -> 17.12., excluded
      ],
      logEntries: [
        { taskId: 1, text: 'Log 1', createdAt: '2026-12-18T10:00:00.000Z' },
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
          { kind: 'step', time: '2026-12-17T23:30:00.000Z', text: 'Step A', comment: 'c1' },
          { kind: 'logEntry', time: '2026-12-18T10:00:00.000Z', text: 'Log 1' },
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

describe('openStepsByPlan', () => {
  it('plan order, step order, at most 5 per task plus the remaining count, done steps excluded, task listed once', () => {
    const plan = [
      { taskId: 1, taskKey: 'T-1', taskTitle: 'Task One' },
      { taskId: 1, taskKey: 'T-1', taskTitle: 'Task One' }, // second block of the same task
      { taskId: 2, taskKey: null, taskTitle: 'Task Two' },
    ]
    const steps = [
      { id: 1, taskId: 1, text: 'A', doneAt: null },
      { id: 2, taskId: 1, text: 'B', doneAt: '2026-12-18T10:00:00.000Z' }, // done, excluded
      { id: 3, taskId: 1, text: 'C', doneAt: null },
      { id: 4, taskId: 1, text: 'D', doneAt: null },
      { id: 5, taskId: 1, text: 'E', doneAt: null },
      { id: 6, taskId: 1, text: 'F', doneAt: null },
      { id: 7, taskId: 2, text: 'G', doneAt: null },
    ]

    const groups = openStepsByPlan({ plan, steps })

    expect(groups).toHaveLength(2)
    expect(groups[0]).toEqual({
      taskId: 1,
      taskKey: 'T-1',
      taskTitle: 'Task One',
      steps: [{ id: 1, text: 'A' }, { id: 3, text: 'C' }, { id: 4, text: 'D' }, { id: 5, text: 'E' }, { id: 6, text: 'F' }],
      moreCount: 0,
    })
    expect(groups[1]).toEqual({ taskId: 2, taskKey: null, taskTitle: 'Task Two', steps: [{ id: 7, text: 'G' }], moreCount: 0 })
  })

  it('keeps a keyed task without open steps as an empty group and leaves out an unkeyed one, in plan order', () => {
    const plan = [
      { taskId: 1, taskKey: 'T-1', taskTitle: 'Task One' },
      { taskId: 2, taskKey: null, taskTitle: 'Daily' },
      { taskId: 3, taskKey: 'T-3', taskTitle: 'Task Three' },
    ]
    const steps = [
      { id: 1, taskId: 1, text: 'A', doneAt: '2026-12-18T10:00:00.000Z' },
      { id: 2, taskId: 3, text: 'B', doneAt: null },
    ]

    expect(openStepsByPlan({ plan, steps })).toEqual([
      { taskId: 1, taskKey: 'T-1', taskTitle: 'Task One', steps: [], moreCount: 0 },
      { taskId: 3, taskKey: 'T-3', taskTitle: 'Task Three', steps: [{ id: 2, text: 'B' }], moreCount: 0 },
    ])
  })

  it('reports the remaining count beyond the per-task maximum', () => {
    const plan = [{ taskId: 1, taskKey: 'T-1', taskTitle: 'Task One' }]
    const steps = Array.from({ length: 7 }, (_, i) => ({ id: i + 1, taskId: 1, text: `S${i}`, doneAt: null }))
    const groups = openStepsByPlan({ plan, steps })
    expect(groups[0]!.steps).toHaveLength(5)
    expect(groups[0]!.moreCount).toBe(2)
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
})

describe('dailyNoteTitle', () => {
  it('formats the title from the date', () => {
    expect(dailyNoteTitle('2026-12-21')).toBe('Daily 21.12.')
    expect(dailyNoteTitle('2026-01-05')).toBe('Daily 5.1.')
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
