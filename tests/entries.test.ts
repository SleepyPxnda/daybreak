import { describe, expect, it } from 'vitest'
import { entriesOfDay, entryCreateSchema, entryPatchSchema } from '../shared/utils/entries'
import { isoToBerlinDay } from '../shared/utils/time'

describe('entryCreateSchema', () => {
  it('trims and needs 1 to 280 characters', () => {
    expect(entryCreateSchema.parse({ text: '  Hallo  ' })).toMatchObject({ text: 'Hallo' })
    expect(() => entryCreateSchema.parse({ text: '   ' })).toThrow()
    expect(entryCreateSchema.parse({ text: 'a'.repeat(280) }).text).toHaveLength(280)
    expect(() => entryCreateSchema.parse({ text: 'a'.repeat(281) })).toThrow()
  })

  it('takes an optional category and task', () => {
    expect(entryCreateSchema.parse({ text: 'Text', category: 'learned', taskId: 3 })).toMatchObject({ category: 'learned', taskId: 3 })
    expect(entryCreateSchema.parse({ text: 'Text', category: null, taskId: null })).toMatchObject({ category: null, taskId: null })
    expect(() => entryCreateSchema.parse({ text: 'Text', category: 'todo' })).toThrow()
  })

  it('accepts only a full ISO timestamp that is not in the future as createdAt', () => {
    expect(entryCreateSchema.parse({ text: 'Text', createdAt: '2026-01-01T10:00:00.000Z' })).toMatchObject({ createdAt: '2026-01-01T10:00:00.000Z' })
    expect(() => entryCreateSchema.parse({ text: 'Text', createdAt: '2099-01-01T10:00:00.000Z' })).toThrow()
    expect(() => entryCreateSchema.parse({ text: 'Text', createdAt: '2026-01-01' })).toThrow()
  })
})

describe('entryPatchSchema', () => {
  it('changes single fields and rejects an empty text or an empty change', () => {
    expect(entryPatchSchema.parse({ category: null })).toEqual({ category: null })
    expect(() => entryPatchSchema.parse({ text: '' })).toThrow()
    expect(() => entryPatchSchema.parse({})).toThrow()
  })
})

describe('entriesOfDay', () => {
  it('filters by the Berlin day across midnight UTC, oldest first', () => {
    const entries = [
      { id: 1, createdAt: '2026-12-18T10:00:00.000Z' },
      { id: 2, createdAt: '2026-12-17T23:30:00.000Z' },
      { id: 3, createdAt: '2026-12-17T22:30:00.000Z' },
      { id: 4, createdAt: '2026-12-18T23:30:00.000Z' },
    ]
    expect(entriesOfDay(entries, '2026-12-18', isoToBerlinDay).map(entry => entry.id)).toEqual([2, 1])
  })
})
