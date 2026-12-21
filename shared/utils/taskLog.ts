import { z } from 'zod'
import type { BlockBasis } from './blocks'
import { actualMinutes } from './blocks'
import type { IsoDate } from './time'

export const TASK_LOG_TEXT_MAX_LENGTH = 280

export const taskLogTextSchema = z.string().trim().min(1).max(TASK_LOG_TEXT_MAX_LENGTH)

const taskLogCreatedAtSchema = z.iso.datetime().refine(
  value => new Date(value).getTime() <= Date.now(),
  'Zeitpunkt darf nicht in der Zukunft liegen',
)

export const taskLogCreateSchema = z.object({
  text: taskLogTextSchema,
  /** ISO timestamp, not in the future - only used to restore an undone entry at its original time */
  createdAt: taskLogCreatedAtSchema.optional(),
})

export const taskLogPatchSchema = z.object({
  text: taskLogTextSchema,
})

export interface TaskLogEntryBasis {
  id: number
  text: string
  createdAt: string
}

export interface TaskLogStepBasis {
  id: number
  text: string
  doneAt: string | null
  comment: string | null
}

export interface TaskLogNoteBasis {
  id: number
  title: string
  createdAt: string
}

export interface TaskLogTaskBasis {
  createdAt: string
  closedAt: string | null
  status: 'open' | 'closed'
}

export type TaskTimelineItem
  = | { kind: 'logEntry', id: number, time: string, text: string }
    | { kind: 'stepDone', id: number, time: string, text: string, comment: string | null }
    | { kind: 'note', id: number, time: string, noteId: number, title: string }
    | { kind: 'taskCreated', time: string }
    | { kind: 'taskClosed', time: string }

export interface TaskTimelineDay {
  date: IsoDate
  bookedMin: number
  items: TaskTimelineItem[]
}

export interface BuildTaskTimelineInput {
  logEntries: TaskLogEntryBasis[]
  steps: TaskLogStepBasis[]
  notes: TaskLogNoteBasis[]
  task: TaskLogTaskBasis
  blocks: Pick<BlockBasis, 'date' | 'start' | 'end' | 'kind' | 'status'>[]
}

/**
 * Task timeline: own log entries, done steps, linked notes, creation/close - grouped by calendar day
 * (newest first) with the booked minutes per day. `toDay` maps an ISO timestamp to its calendar day,
 * injected so tests are deterministic.
 */
export function buildTaskTimeline(input: BuildTaskTimelineInput, toDay: (timestamp: string) => IsoDate): TaskTimelineDay[] {
  const items: TaskTimelineItem[] = [
    ...input.logEntries.map(entry => ({ kind: 'logEntry' as const, id: entry.id, time: entry.createdAt, text: entry.text })),
    ...input.steps
      .filter((step): step is TaskLogStepBasis & { doneAt: string } => step.doneAt !== null)
      .map(step => ({ kind: 'stepDone' as const, id: step.id, time: step.doneAt, text: step.text, comment: step.comment })),
    ...input.notes.map(note => ({ kind: 'note' as const, id: note.id, time: note.createdAt, noteId: note.id, title: note.title })),
    { kind: 'taskCreated' as const, time: input.task.createdAt },
    ...(input.task.status === 'closed' && input.task.closedAt ? [{ kind: 'taskClosed' as const, time: input.task.closedAt }] : []),
  ]

  const blocksByDay = new Map<IsoDate, BuildTaskTimelineInput['blocks']>()
  for (const block of input.blocks) blocksByDay.set(block.date, [...(blocksByDay.get(block.date) ?? []), block])
  const bookedByDay = new Map<IsoDate, number>([...blocksByDay.entries()].map(([date, blocks]) => [date, actualMinutes(blocks)]))

  const itemsByDay = new Map<IsoDate, TaskTimelineItem[]>()
  for (const item of items) {
    const date = toDay(item.time)
    itemsByDay.set(date, [...(itemsByDay.get(date) ?? []), item])
  }

  const dates = new Set([
    ...itemsByDay.keys(),
    ...[...bookedByDay.entries()].filter(([, min]) => min > 0).map(([date]) => date),
  ])

  return [...dates].sort().reverse().map(date => ({
    date,
    bookedMin: bookedByDay.get(date) ?? 0,
    items: (itemsByDay.get(date) ?? []).sort((a, b) => b.time.localeCompare(a.time)),
  }))
}
