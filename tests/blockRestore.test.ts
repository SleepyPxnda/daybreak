import { describe, expect, it } from 'vitest'
import { blockRestoreSchema } from '../shared/utils/blockRestore'

const deletedBlock = {
  id: 7,
  date: '2026-12-22',
  start: 540,
  end: 600,
  kind: 'work',
  status: 'booked',
  taskId: 3,
  accountId: 1,
  note: 'Code-Review',
  templateId: 2,
  calendarKey: 'meeting@example|20261222T090000Z',
  calendarDetached: true,
  calendarAssignmentOverride: true,
  createdAt: '2026-12-22T08:00:00.000Z',
}

describe('blockRestoreSchema', () => {
  it('keeps every field of a deleted block except its id', () => {
    const { id, ...withoutId } = deletedBlock
    expect(id).toBe(7)
    expect(blockRestoreSchema.parse(deletedBlock)).toEqual(withoutId)
  })

  it('accepts a break without assignment, template and calendar event', () => {
    const plainBreak = { ...deletedBlock, kind: 'break', taskId: null, accountId: null, note: null, templateId: null, calendarKey: null, calendarDetached: false, calendarAssignmentOverride: false }
    expect(blockRestoreSchema.safeParse(plainBreak).success).toBe(true)
  })

  it('rejects times off the grid and a creation time in the future', () => {
    expect(blockRestoreSchema.safeParse({ ...deletedBlock, start: 545 }).success).toBe(false)
    expect(blockRestoreSchema.safeParse({ ...deletedBlock, createdAt: '2999-01-01T00:00:00.000Z' }).success).toBe(false)
  })
})
