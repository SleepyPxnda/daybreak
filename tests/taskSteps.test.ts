import { describe, expect, it } from 'vitest'
import { taskStepCommentSchema, taskStepTextSchema, stepProgress, currentTaskId } from '../shared/utils/taskSteps'

describe('taskStepTextSchema', () => {
  it('trims and requires at least one character', () => {
    expect(taskStepTextSchema.parse('  Hallo  ')).toBe('Hallo')
    expect(() => taskStepTextSchema.parse('   ')).toThrow()
    expect(() => taskStepTextSchema.parse('')).toThrow()
  })

  it('rejects more than 200 characters', () => {
    expect(() => taskStepTextSchema.parse('a'.repeat(201))).toThrow()
    expect(taskStepTextSchema.parse('a'.repeat(200))).toHaveLength(200)
  })
})

describe('taskStepCommentSchema', () => {
  it('trims, maps empty to null, keeps null', () => {
    expect(taskStepCommentSchema.parse('  Erledigt  ')).toBe('Erledigt')
    expect(taskStepCommentSchema.parse('   ')).toBeNull()
    expect(taskStepCommentSchema.parse(null)).toBeNull()
  })

  it('rejects more than 280 characters', () => {
    expect(() => taskStepCommentSchema.parse('a'.repeat(281))).toThrow()
    expect(taskStepCommentSchema.parse('a'.repeat(280))).toHaveLength(280)
  })
})

describe('stepProgress', () => {
  it('counts done and total', () => {
    expect(stepProgress([{ doneAt: '2026-01-01T00:00:00Z' }, { doneAt: null }, { doneAt: '2026-01-02T00:00:00Z' }])).toEqual({ done: 2, total: 3 })
    expect(stepProgress([])).toEqual({ done: 0, total: 0 })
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
