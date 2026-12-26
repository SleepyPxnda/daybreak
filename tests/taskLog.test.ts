import { describe, expect, it } from 'vitest'
import { buildTaskTimeline, taskLogCreateSchema, taskLogPatchSchema, taskLogTextSchema } from '../shared/utils/taskLog'
import { isoToBerlinDay } from '../shared/utils/time'

describe('taskLogTextSchema', () => {
  it('trims and requires at least one character', () => {
    expect(taskLogTextSchema.parse('  Hallo  ')).toBe('Hallo')
    expect(() => taskLogTextSchema.parse('   ')).toThrow()
    expect(() => taskLogTextSchema.parse('')).toThrow()
  })

  it('rejects more than 280 characters', () => {
    expect(() => taskLogTextSchema.parse('a'.repeat(281))).toThrow()
    expect(taskLogTextSchema.parse('a'.repeat(280))).toHaveLength(280)
  })
})

describe('taskLogCreateSchema', () => {
  it('createdAt is optional and rejects a future timestamp', () => {
    expect(taskLogCreateSchema.parse({ text: 'Text' })).toEqual({ text: 'Text', createdAt: undefined })
    expect(taskLogCreateSchema.parse({ text: 'Text', createdAt: '2026-01-01T10:00:00.000Z' })).toMatchObject({ createdAt: '2026-01-01T10:00:00.000Z' })
    expect(() => taskLogCreateSchema.parse({ text: 'Text', createdAt: '2099-01-01T10:00:00.000Z' })).toThrow()
  })

  it('createdAt must be a full ISO timestamp', () => {
    expect(() => taskLogCreateSchema.parse({ text: 'Text', createdAt: '2026-12-01' })).toThrow()
    expect(() => taskLogCreateSchema.parse({ text: 'Text', createdAt: 'Dec 1, 2026' })).toThrow()
  })
})

describe('taskLogPatchSchema', () => {
  it('requires text', () => {
    expect(taskLogPatchSchema.parse({ text: ' Hallo ' })).toEqual({ text: 'Hallo' })
    expect(() => taskLogPatchSchema.parse({ text: '' })).toThrow()
  })
})

const toDay = (iso: string) => iso.slice(0, 10)

describe('buildTaskTimeline', () => {
  const task = { createdAt: '2026-12-14T07:45:00.000Z', closedAt: null, status: 'open' as const }

  it('groups by Berlin day across midnight UTC, newest day and newest row first', () => {
    const days = buildTaskTimeline({
      logEntries: [
        { id: 1, text: 'Vor Mitternacht in Berlin', createdAt: '2026-12-17T22:30:00.000Z' }, // 23:30 Berlin -> 17.
        { id: 2, text: 'Nach Mitternacht in Berlin', createdAt: '2026-12-17T23:30:00.000Z' }, // 00:30 Berlin -> 18.
        { id: 3, text: 'Mittags', createdAt: '2026-12-18T10:00:00.000Z' },
      ],
      todos: [],
      notes: [],
      task,
      blocks: [],
    }, isoToBerlinDay)

    expect(days.map(d => d.date)).toEqual(['2026-12-18', '2026-12-17', '2026-12-14'])
    expect(days[0]!.items.map(i => ('id' in i ? i.id : undefined))).toEqual([3, 2])
    expect(days[1]!.items.map(i => ('id' in i ? i.id : undefined))).toEqual([1])
  })

  it('every row kind with its time source', () => {
    const days = buildTaskTimeline({
      logEntries: [{ id: 1, text: 'Log', createdAt: '2026-12-18T09:00:00.000Z' }],
      todos: [
        { id: 2, text: 'Erledigt', doneAt: '2026-12-18T10:00:00.000Z', comment: 'Kommentar' },
        { id: 3, text: 'Offen', doneAt: null, comment: null },
      ],
      notes: [{ id: 4, title: 'Notiz', createdAt: '2026-12-18T11:00:00.000Z' }],
      task: { createdAt: '2026-12-18T08:00:00.000Z', closedAt: '2026-12-18T12:00:00.000Z', status: 'closed' },
      blocks: [],
    }, toDay)

    expect(days).toHaveLength(1)
    expect(days[0]!.items).toEqual([
      { kind: 'taskClosed', time: '2026-12-18T12:00:00.000Z' },
      { kind: 'note', id: 4, time: '2026-12-18T11:00:00.000Z', noteId: 4, title: 'Notiz' },
      { kind: 'todoDone', id: 2, time: '2026-12-18T10:00:00.000Z', text: 'Erledigt', comment: 'Kommentar' },
      { kind: 'logEntry', id: 1, time: '2026-12-18T09:00:00.000Z', text: 'Log' },
      { kind: 'taskCreated', time: '2026-12-18T08:00:00.000Z' },
    ])
  })

  it('does not show "abgeschlossen" for an open task', () => {
    const days = buildTaskTimeline({ logEntries: [], todos: [], notes: [], task, blocks: [] }, toDay)
    expect(days[0]!.items.map(i => i.kind)).toEqual(['taskCreated'])
  })

  it('booked minutes per day count only booked work blocks', () => {
    const days = buildTaskTimeline({
      logEntries: [],
      todos: [],
      notes: [],
      task,
      blocks: [
        { date: '2026-12-18', start: 540, end: 600, kind: 'work', status: 'booked' },
        { date: '2026-12-18', start: 600, end: 660, kind: 'work', status: 'planned' },
        { date: '2026-12-18', start: 660, end: 690, kind: 'break', status: 'booked' },
      ],
    }, toDay)

    const day = days.find(d => d.date === '2026-12-18')!
    expect(day.bookedMin).toBe(60)
  })

  it('a day with only booked time still appears, with only its header', () => {
    const days = buildTaskTimeline({
      logEntries: [],
      todos: [],
      notes: [],
      task: { createdAt: '2026-12-10T08:00:00.000Z', closedAt: null, status: 'open' },
      blocks: [{ date: '2026-12-15', start: 540, end: 600, kind: 'work', status: 'booked' }],
    }, toDay)

    const day = days.find(d => d.date === '2026-12-15')!
    expect(day).toBeDefined()
    expect(day.bookedMin).toBe(60)
    expect(day.items).toEqual([])
  })
})
