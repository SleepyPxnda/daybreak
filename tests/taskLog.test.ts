import { describe, expect, it } from 'vitest'
import { buildTaskTimeline } from '../shared/utils/taskLog'
import { isoToBerlinDay } from '../shared/utils/time'

const toDay = (iso: string) => iso.slice(0, 10)

describe('buildTaskTimeline', () => {
  const task = { createdAt: '2026-12-14T07:45:00.000Z', closedAt: null, status: 'open' as const }

  it('groups by Berlin day across midnight UTC, newest day and newest row first', () => {
    const days = buildTaskTimeline({
      entries: [
        { id: 1, category: null, text: 'Vor Mitternacht in Berlin', createdAt: '2026-12-17T22:30:00.000Z' }, // 23:30 Berlin -> 17.
        { id: 2, category: null, text: 'Nach Mitternacht in Berlin', createdAt: '2026-12-17T23:30:00.000Z' }, // 00:30 Berlin -> 18.
        { id: 3, category: null, text: 'Mittags', createdAt: '2026-12-18T10:00:00.000Z' },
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
      entries: [{ id: 1, text: 'Log', category: 'learned', createdAt: '2026-12-18T09:00:00.000Z' }],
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
      { kind: 'entry', id: 1, time: '2026-12-18T09:00:00.000Z', text: 'Log', category: 'learned' },
      { kind: 'taskCreated', time: '2026-12-18T08:00:00.000Z' },
    ])
  })

  it('does not show "abgeschlossen" for an open task', () => {
    const days = buildTaskTimeline({ entries: [], todos: [], notes: [], task, blocks: [] }, toDay)
    expect(days[0]!.items.map(i => i.kind)).toEqual(['taskCreated'])
  })

  it('booked minutes per day count only booked work blocks', () => {
    const days = buildTaskTimeline({
      entries: [],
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
      entries: [],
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
